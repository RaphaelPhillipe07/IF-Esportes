import type { FormatoTorneio, Papel, StatusPartida } from '../../generated/prisma/enums.js'
import { registrarLog } from '../../lib/auditoria.js'
import { agoraLocal, deData, paraData } from '../../lib/calendario.js'
import { AppError, naoEncontrado, semPermissao } from '../../lib/erros.js'
import { prisma, type Tx } from '../../lib/prisma.js'
import { chaveEliminatoria, chavePontosCorridos, classificar, proximoJogo } from './chave.js'

/** RN-08: tamanho do elenco para inscrever uma equipe em torneio. */
export const ELENCO = { minimo: 8, maximo: 14 } as const

export type Ator = { id: string; papel: Papel; atleticaId: string | null }

export async function carregarAtor(usuario: { id: string; papel: Papel }): Promise<Ator> {
  const dados = await prisma.usuario.findUnique({ where: { id: usuario.id }, select: { atleticaId: true } })
  return { ...usuario, atleticaId: dados?.atleticaId ?? null }
}

/** Organizador do torneio (atlética dona ou, sem atlética, a coordenação) ou ADMIN. */
export function podeGerir(ator: Ator | null | undefined, torneio: { atleticaId: string | null }) {
  if (!ator) return false
  if (ator.papel === 'ADMIN') return true
  return ator.papel === 'ATLETICA' && ator.atleticaId !== null && ator.atleticaId === torneio.atleticaId
}

function exigirGestao(ator: Ator, torneio: { atleticaId: string | null }) {
  if (!podeGerir(ator, torneio)) throw semPermissao('Só a organização do torneio ou a coordenação podem fazer isso.')
}

/** Status pelo calendário: depois do fim = encerrado; entre início e fim = andamento; antes = abertas. */
export function statusDoTorneio(torneio: { inicio: Date; fim: Date }, hoje = agoraLocal().data) {
  if (hoje > deData(torneio.fim)) return 'encerrado' as const
  if (hoje >= deData(torneio.inicio)) return 'andamento' as const
  return 'abertas' as const
}

function inscricoesAbertas(torneio: { inscricoesAbertas: boolean; inscricoesAte: Date }) {
  return torneio.inscricoesAbertas && agoraLocal().data <= deData(torneio.inscricoesAte)
}

const incluirResumo = {
  modalidade: { select: { slug: true, nome: true } },
  atletica: { select: { id: true, nome: true } },
  equipes: { where: { status: 'APROVADA' as const }, select: { equipe: { select: { _count: { select: { atletas: true } } } } } },
  _count: { select: { partidas: true, participantes: true } },
}

type TorneioComResumo = Awaited<ReturnType<typeof buscarComResumo>>
const buscarComResumo = (slug: string) => prisma.torneio.findUnique({ where: { slug }, include: incluirResumo })

function torneioPublico(torneio: NonNullable<TorneioComResumo>) {
  const atletas =
    torneio.formato === 'INDIVIDUAL'
      ? torneio._count.participantes
      : torneio.equipes.reduce((total, item) => total + item.equipe._count.atletas, 0)
  return {
    id: torneio.id,
    slug: torneio.slug,
    nome: torneio.nome,
    modalidade: torneio.modalidade,
    descricao: torneio.descricao,
    local: torneio.local,
    inicio: deData(torneio.inicio),
    fim: deData(torneio.fim),
    inscricoesAte: deData(torneio.inscricoesAte),
    formato: torneio.formato,
    formatoDescricao: torneio.formatoDescricao,
    regulamentoUrl: torneio.regulamentoUrl,
    organizador: torneio.atletica?.nome ?? 'Coordenação de Esportes',
    atleticaId: torneio.atleticaId,
    status: statusDoTorneio(torneio),
    inscricoesAbertas: inscricoesAbertas(torneio),
    chavePublicada: torneio.chavePublicada,
    equipes: torneio.equipes.length,
    jogos: torneio._count.partidas,
    atletas,
  }
}

// ── Consulta pública (RF-04.1 / RF-04.2) ────────────────────────────────

export async function listar() {
  const torneios = await prisma.torneio.findMany({ include: incluirResumo, orderBy: { inicio: 'asc' } })
  return torneios.map(torneioPublico)
}

function partidaPublica(partida: {
  id: string
  rodada: number
  posicao: number
  fase: string
  equipeA: { id: string; nome: string } | null
  equipeB: { id: string; nome: string } | null
  inicio: Date | null
  local: string | null
  placarA: number | null
  placarB: number | null
  status: StatusPartida
}) {
  return {
    id: partida.id,
    rodada: partida.rodada,
    posicao: partida.posicao,
    fase: partida.fase,
    equipeA: partida.equipeA,
    equipeB: partida.equipeB,
    inicio: partida.inicio,
    local: partida.local,
    placarA: partida.placarA,
    placarB: partida.placarB,
    status: partida.status,
  }
}

/** Detalhe com chave, classificação e resultados. A chave só aparece ao público depois de publicada. */
export async function detalhar(slug: string, ator?: Ator | null) {
  const torneio = await buscarComResumo(slug)
  if (!torneio) throw naoEncontrado('Torneio')
  const gestor = podeGerir(ator, torneio)

  const [inscricoes, partidas, participantes] = await Promise.all([
    prisma.torneioEquipe.findMany({
      where: { torneioId: torneio.id, ...(gestor ? {} : { status: 'APROVADA' as const }) },
      include: {
        equipe: {
          include: { atletica: { select: { nome: true } }, modalidade: { select: { nome: true } }, _count: { select: { atletas: true } } },
        },
      },
      orderBy: { criadoEm: 'asc' },
    }),
    prisma.partida.findMany({
      where: { torneioId: torneio.id },
      include: { equipeA: { select: { id: true, nome: true } }, equipeB: { select: { id: true, nome: true } } },
      orderBy: [{ rodada: 'asc' }, { posicao: 'asc' }],
    }),
    prisma.participacaoIndividual.findMany({
      where: { torneioId: torneio.id },
      include: { usuario: { select: { id: true, nome: true } } },
      orderBy: [{ colocacao: { sort: 'asc', nulls: 'last' } }, { criadoEm: 'asc' }],
    }),
  ])

  const mostrarChave = torneio.chavePublicada || gestor
  const aprovadas = inscricoes.filter((item) => item.status === 'APROVADA').map((item) => item.equipe)
  const homologadas = partidas.filter((partida) => partida.status === 'HOMOLOGADA')

  return {
    ...torneioPublico(torneio),
    podeGerir: gestor,
    inscricoesEquipes: inscricoes.map((item) => ({
      id: item.id,
      status: item.status,
      criadoEm: item.criadoEm,
      equipe: {
        id: item.equipe.id,
        nome: item.equipe.nome,
        atletica: item.equipe.atletica.nome,
        modalidade: item.equipe.modalidade.nome,
        genero: item.equipe.genero,
        atletas: item.equipe._count.atletas,
      },
    })),
    partidas: mostrarChave ? partidas.map(partidaPublica) : [],
    classificacao: torneio.formato === 'INDIVIDUAL' || !mostrarChave ? [] : classificar(aprovadas, homologadas),
    participantes: participantes.map((item) => ({
      id: item.id,
      usuarioId: item.usuario.id,
      nome: item.usuario.nome,
      prova: item.prova,
      colocacao: item.colocacao,
      resultado: item.resultado,
    })),
  }
}

// ── Criação e edição (RF-04.3) ───────────────────────────────────────────

function slugificar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70)
}

type DadosTorneio = {
  nome: string
  modalidadeSlug?: string | null
  descricao: string
  local: string
  inicio: string
  fim: string
  inscricoesAte: string
  formato: FormatoTorneio
  formatoDescricao?: string | null
  regulamentoUrl?: string | null
}

async function modalidadeId(slug: string | null | undefined) {
  if (!slug) return null
  const modalidade = await prisma.modalidade.findUnique({ where: { slug } })
  if (!modalidade) throw new AppError(400, 'MODALIDADE_INVALIDA', 'Modalidade não encontrada.', { modalidadeSlug: ['Modalidade inválida.'] })
  return modalidade.id
}

export async function criar(ator: Ator, dados: DadosTorneio, ip?: string) {
  if (ator.papel === 'ATLETICA' && !ator.atleticaId) {
    throw new AppError(403, 'SEM_ATLETICA', 'Seu usuário não está vinculado a uma atlética. Fale com a coordenação.')
  }
  if (dados.formato !== 'INDIVIDUAL' && !dados.modalidadeSlug) {
    throw new AppError(400, 'MODALIDADE_OBRIGATORIA', 'Torneios por equipes precisam de modalidade.', { modalidadeSlug: ['Escolha a modalidade.'] })
  }

  const base = slugificar(dados.nome) || 'torneio'
  let slug = base
  for (let n = 2; await prisma.torneio.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`

  const torneio = await prisma.torneio.create({
    data: {
      slug,
      nome: dados.nome,
      modalidadeId: await modalidadeId(dados.modalidadeSlug),
      descricao: dados.descricao,
      local: dados.local,
      inicio: paraData(dados.inicio),
      fim: paraData(dados.fim),
      inscricoesAte: paraData(dados.inscricoesAte),
      formato: dados.formato,
      formatoDescricao: dados.formatoDescricao ?? null,
      regulamentoUrl: dados.regulamentoUrl ?? null,
      atleticaId: ator.papel === 'ATLETICA' ? ator.atleticaId : null,
      criadoPorId: ator.id,
    },
  })
  await registrarLog({ usuarioId: ator.id, acao: 'TORNEIO_CRIADO', entidade: 'Torneio', entidadeId: torneio.id, detalhes: { slug, ...dados }, ip })
  return detalhar(slug, ator)
}

export async function atualizar(
  ator: Ator,
  slug: string,
  dados: Partial<DadosTorneio> & { inscricoesAbertas?: boolean; chavePublicada?: boolean },
  ip?: string,
) {
  const antes = await prisma.torneio.findUnique({ where: { slug } })
  if (!antes) throw naoEncontrado('Torneio')
  exigirGestao(ator, antes)

  const inicio = dados.inicio ?? deData(antes.inicio)
  const fim = dados.fim ?? deData(antes.fim)
  const inscricoesAte = dados.inscricoesAte ?? deData(antes.inscricoesAte)
  if (inicio > fim || inscricoesAte > fim) {
    throw new AppError(400, 'DATAS_INVALIDAS', 'Revise as datas: início antes do fim e inscrições até o fim.', { fim: ['Datas inconsistentes.'] })
  }

  await prisma.torneio.update({
    where: { slug },
    data: {
      nome: dados.nome,
      descricao: dados.descricao,
      local: dados.local,
      inicio: dados.inicio ? paraData(dados.inicio) : undefined,
      fim: dados.fim ? paraData(dados.fim) : undefined,
      inscricoesAte: dados.inscricoesAte ? paraData(dados.inscricoesAte) : undefined,
      formatoDescricao: dados.formatoDescricao,
      regulamentoUrl: dados.regulamentoUrl,
      inscricoesAbertas: dados.inscricoesAbertas,
      chavePublicada: dados.chavePublicada,
    },
  })
  await registrarLog({
    usuarioId: ator.id,
    acao: 'TORNEIO_ATUALIZADO',
    entidade: 'Torneio',
    entidadeId: antes.id,
    detalhes: { antes: { nome: antes.nome, local: antes.local, inscricoesAbertas: antes.inscricoesAbertas, chavePublicada: antes.chavePublicada }, depois: dados },
    ip,
  })
  return detalhar(slug, ator)
}

// ── Inscrição de equipes (RF-04.4 / RN-08) ───────────────────────────────

export async function inscreverEquipe(ator: Ator, slug: string, equipeId: string, ip?: string) {
  const torneio = await prisma.torneio.findUnique({ where: { slug } })
  if (!torneio) throw naoEncontrado('Torneio')
  if (torneio.formato === 'INDIVIDUAL') throw new AppError(409, 'TORNEIO_INDIVIDUAL', 'Este torneio é individual: a inscrição é feita pelo próprio atleta.')
  if (!inscricoesAbertas(torneio)) throw new AppError(409, 'INSCRICOES_ENCERRADAS', 'As inscrições deste torneio estão encerradas.')

  const equipe = await prisma.equipe.findUnique({ where: { id: equipeId }, include: { _count: { select: { atletas: true } }, modalidade: true } })
  if (!equipe) throw naoEncontrado('Equipe')
  if (ator.papel !== 'ADMIN' && equipe.atleticaId !== ator.atleticaId) throw semPermissao('Você só inscreve equipes da sua atlética.')
  if (torneio.modalidadeId && equipe.modalidadeId !== torneio.modalidadeId) {
    throw new AppError(409, 'MODALIDADE_DIFERENTE', `A equipe é de ${equipe.modalidade.nome}, diferente da modalidade do torneio.`)
  }
  if (equipe._count.atletas < ELENCO.minimo || equipe._count.atletas > ELENCO.maximo) {
    throw new AppError(
      409,
      'ELENCO_INVALIDO',
      `A equipe precisa ter de ${ELENCO.minimo} a ${ELENCO.maximo} atletas para se inscrever (tem ${equipe._count.atletas}). (RN-08)`,
    )
  }
  if (await prisma.torneioEquipe.findUnique({ where: { torneioId_equipeId: { torneioId: torneio.id, equipeId } } })) {
    throw new AppError(409, 'JA_INSCRITA', 'Esta equipe já está inscrita neste torneio.')
  }

  const inscricao = await prisma.torneioEquipe.create({ data: { torneioId: torneio.id, equipeId, inscritaPorId: ator.id } })
  await registrarLog({ usuarioId: ator.id, acao: 'EQUIPE_INSCRITA_TORNEIO', entidade: 'TorneioEquipe', entidadeId: inscricao.id, detalhes: { torneio: slug, equipe: equipe.nome }, ip })
  return { id: inscricao.id, status: inscricao.status }
}

export async function decidirInscricao(ator: Ator, slug: string, inscricaoId: string, aprovar: boolean, ip?: string) {
  const inscricao = await prisma.torneioEquipe.findUnique({ where: { id: inscricaoId }, include: { torneio: true, equipe: true } })
  if (!inscricao || inscricao.torneio.slug !== slug) throw naoEncontrado('Inscrição')
  exigirGestao(ator, inscricao.torneio)
  if (await prisma.partida.count({ where: { torneioId: inscricao.torneioId } })) {
    throw new AppError(409, 'CHAVE_GERADA', 'A chave já foi gerada; refaça a chave antes de mudar as equipes.')
  }

  const atualizada = await prisma.torneioEquipe.update({
    where: { id: inscricaoId },
    data: { status: aprovar ? 'APROVADA' : 'RECUSADA', decididaPorId: ator.id },
  })
  await registrarLog({
    usuarioId: ator.id,
    acao: aprovar ? 'INSCRICAO_EQUIPE_APROVADA' : 'INSCRICAO_EQUIPE_RECUSADA',
    entidade: 'TorneioEquipe',
    entidadeId: inscricaoId,
    detalhes: { torneio: slug, equipe: inscricao.equipe.nome },
    ip,
  })
  return { id: atualizada.id, status: atualizada.status }
}

// ── Chave (RF-04.2 / RF-04.3) ────────────────────────────────────────────

export async function gerarChave(ator: Ator, slug: string, ip?: string) {
  const torneio = await prisma.torneio.findUnique({ where: { slug } })
  if (!torneio) throw naoEncontrado('Torneio')
  exigirGestao(ator, torneio)
  if (torneio.formato === 'INDIVIDUAL') throw new AppError(409, 'TORNEIO_INDIVIDUAL', 'Torneio individual não tem chave.')
  if (await prisma.partida.count({ where: { torneioId: torneio.id, status: { not: 'AGENDADA' } } })) {
    throw new AppError(409, 'CHAVE_EM_ANDAMENTO', 'Há jogos com resultado lançado; a chave não pode ser refeita.')
  }

  const aprovadas = await prisma.torneioEquipe.findMany({
    where: { torneioId: torneio.id, status: 'APROVADA' },
    orderBy: { criadoEm: 'asc' },
    select: { equipeId: true },
  })
  if (aprovadas.length < 2) throw new AppError(409, 'EQUIPES_INSUFICIENTES', 'São necessárias pelo menos 2 equipes aprovadas.')
  const ids = aprovadas.map((item) => item.equipeId)

  await prisma.$transaction(async (tx) => {
    await tx.partida.deleteMany({ where: { torneioId: torneio.id } })
    if (torneio.formato === 'ELIMINATORIA') {
      const { jogos, avancosPorBye } = chaveEliminatoria(ids)
      await tx.partida.createMany({ data: jogos.map((jogo) => ({ ...jogo, torneioId: torneio.id, local: torneio.local })) })
      for (const avanco of avancosPorBye) await posicionarEquipe(tx, torneio.id, avanco.rodada, avanco.posicao, avanco.lado, avanco.equipeId)
    } else {
      await tx.partida.createMany({ data: chavePontosCorridos(ids).map((jogo) => ({ ...jogo, torneioId: torneio.id, local: torneio.local })) })
    }
    await tx.torneio.update({ where: { id: torneio.id }, data: { inscricoesAbertas: false } })
  })
  await registrarLog({ usuarioId: ator.id, acao: 'CHAVE_GERADA', entidade: 'Torneio', entidadeId: torneio.id, detalhes: { equipes: ids.length }, ip })
  return detalhar(slug, ator)
}

async function posicionarEquipe(tx: Tx, torneioId: string, rodada: number, posicao: number, lado: 'A' | 'B', equipeId: string | null) {
  await tx.partida.update({
    where: { torneioId_rodada_posicao: { torneioId, rodada, posicao } },
    data: lado === 'A' ? { equipeAId: equipeId } : { equipeBId: equipeId },
  })
}

// ── Resultados (RF-04.5 / RN-03) ─────────────────────────────────────────

type DadosResultado = {
  placarA: number
  placarB: number
  status: 'EM_ANDAMENTO' | 'HOMOLOGADA'
  inicio?: string | null
  local?: string | null
  justificativa?: string
}

/**
 * Lança ou homologa um resultado. Resultado já homologado só muda com
 * justificativa, e o log guarda antes/depois (RN-03). Na eliminatória, ao
 * homologar, o vencedor avança para o próximo jogo.
 */
export async function registrarResultado(ator: Ator, partidaId: string, dados: DadosResultado, ip?: string) {
  const partida = await prisma.partida.findUnique({ where: { id: partidaId }, include: { torneio: true } })
  if (!partida) throw naoEncontrado('Partida')
  exigirGestao(ator, partida.torneio)
  if (!partida.equipeAId || !partida.equipeBId) {
    throw new AppError(409, 'CONFRONTO_INDEFINIDO', 'Os dois lados do confronto ainda não estão definidos.')
  }

  const eliminatoria = partida.torneio.formato === 'ELIMINATORIA'
  const jaHomologada = partida.status === 'HOMOLOGADA'
  if (jaHomologada && (!dados.justificativa || dados.justificativa.trim().length < 10)) {
    throw new AppError(409, 'JUSTIFICATIVA_OBRIGATORIA', 'Resultado homologado só pode ser alterado com justificativa (mín. 10 caracteres). (RN-03)', {
      justificativa: ['Informe o motivo da alteração.'],
    })
  }
  if (dados.status === 'HOMOLOGADA' && eliminatoria && dados.placarA === dados.placarB) {
    throw new AppError(409, 'EMPATE_NA_ELIMINATORIA', 'Na eliminatória não há empate: informe o placar com o desempate (prorrogação/pênaltis).')
  }
  if (jaHomologada && dados.status !== 'HOMOLOGADA') {
    throw new AppError(409, 'STATUS_INVALIDO', 'Um resultado homologado não volta a "em andamento".')
  }

  const vencedorAntes = jaHomologada ? ((partida.placarA ?? 0) > (partida.placarB ?? 0) ? partida.equipeAId : partida.equipeBId) : null
  const vencedor = dados.placarA > dados.placarB ? partida.equipeAId : partida.equipeBId

  await prisma.$transaction(async (tx) => {
    if (eliminatoria && dados.status === 'HOMOLOGADA') {
      const destino = proximoJogo(partida.rodada, partida.posicao)
      const seguinte = await tx.partida.findUnique({
        where: { torneioId_rodada_posicao: { torneioId: partida.torneioId, rodada: destino.rodada, posicao: destino.posicao } },
      })
      if (seguinte) {
        if (vencedorAntes && vencedorAntes !== vencedor && seguinte.status !== 'AGENDADA') {
          throw new AppError(409, 'JOGO_SEGUINTE_INICIADO', 'O vencedor mudaria, mas o jogo seguinte já teve resultado lançado.')
        }
        await posicionarEquipe(tx, partida.torneioId, destino.rodada, destino.posicao, destino.lado, vencedor)
      }
    }
    await tx.partida.update({
      where: { id: partidaId },
      data: {
        placarA: dados.placarA,
        placarB: dados.placarB,
        status: dados.status,
        inicio: dados.inicio === undefined ? undefined : dados.inicio ? new Date(dados.inicio) : null,
        local: dados.local === undefined ? undefined : dados.local,
        ...(dados.status === 'HOMOLOGADA' && !jaHomologada ? { homologadaEm: new Date(), homologadaPorId: ator.id } : {}),
      },
    })
    await registrarLog(
      {
        usuarioId: ator.id,
        acao: jaHomologada ? 'RESULTADO_ALTERADO' : dados.status === 'HOMOLOGADA' ? 'RESULTADO_HOMOLOGADO' : 'RESULTADO_LANCADO',
        entidade: 'Partida',
        entidadeId: partidaId,
        detalhes: {
          torneio: partida.torneio.slug,
          antes: { placarA: partida.placarA, placarB: partida.placarB, status: partida.status },
          depois: { placarA: dados.placarA, placarB: dados.placarB, status: dados.status },
          ...(dados.justificativa ? { justificativa: dados.justificativa } : {}),
        },
        ip,
      },
      tx,
    )
  })
  return detalhar(partida.torneio.slug, ator)
}

// ── Torneios individuais ─────────────────────────────────────────────────

export async function participar(usuarioId: string, slug: string, prova: string | undefined, ip?: string) {
  const torneio = await prisma.torneio.findUnique({ where: { slug } })
  if (!torneio) throw naoEncontrado('Torneio')
  if (torneio.formato !== 'INDIVIDUAL') throw new AppError(409, 'TORNEIO_POR_EQUIPES', 'Neste torneio a inscrição é feita pela equipe/atlética.')
  if (!inscricoesAbertas(torneio)) throw new AppError(409, 'INSCRICOES_ENCERRADAS', 'As inscrições deste torneio estão encerradas.')
  if (await prisma.participacaoIndividual.findUnique({ where: { torneioId_usuarioId: { torneioId: torneio.id, usuarioId } } })) {
    throw new AppError(409, 'JA_INSCRITO', 'Você já está inscrito neste torneio.')
  }
  const participacao = await prisma.participacaoIndividual.create({ data: { torneioId: torneio.id, usuarioId, prova: prova ?? null } })
  await registrarLog({ usuarioId, acao: 'PARTICIPACAO_INDIVIDUAL', entidade: 'Torneio', entidadeId: torneio.id, detalhes: { prova: prova ?? null }, ip })
  return { id: participacao.id }
}

export async function definirColocacao(
  ator: Ator,
  slug: string,
  participacaoId: string,
  dados: { colocacao: number | null; resultado?: string | null },
  ip?: string,
) {
  const participacao = await prisma.participacaoIndividual.findUnique({ where: { id: participacaoId }, include: { torneio: true } })
  if (!participacao || participacao.torneio.slug !== slug) throw naoEncontrado('Participação')
  exigirGestao(ator, participacao.torneio)
  await prisma.participacaoIndividual.update({ where: { id: participacaoId }, data: { colocacao: dados.colocacao, resultado: dados.resultado } })
  await registrarLog({
    usuarioId: ator.id,
    acao: 'COLOCACAO_DEFINIDA',
    entidade: 'ParticipacaoIndividual',
    entidadeId: participacaoId,
    detalhes: { antes: { colocacao: participacao.colocacao, resultado: participacao.resultado }, depois: dados },
    ip,
  })
  return detalhar(slug, ator)
}
