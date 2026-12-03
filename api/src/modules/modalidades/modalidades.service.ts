import type { Prisma, Turma } from '../../generated/prisma/client.js'
import { registrarLog } from '../../lib/auditoria.js'
import { AppError, naoEncontrado } from '../../lib/erros.js'
import { descreverDias, descreverHorario, horariosConflitam, type FaixaHorario } from '../../lib/horario.js'
import { prisma } from '../../lib/prisma.js'
import {
  contarOcupacao,
  enviarAvisos,
  expirarPromocoesVencidas,
  OCUPAM_VAGA,
  promoverDaFila,
  travarTurma,
} from '../inscricoes/vagas.js'
import type {
  AtualizarModalidadeInput,
  AtualizarTurmaInput,
  CriarModalidadeInput,
  CriarTurmaInput,
} from './modalidades.schemas.js'

type Ocupacao = { ocupadas: number; fila: number }

/**
 * Situação exibida no catálogo (mesmos rótulos do protótipo). Com a chave
 * "Inscrições abertas" desligada pela coordenação, vira `encerrada`.
 */
function situacao(restantes: number, inscricoesAbertas = true) {
  if (!inscricoesAbertas) return 'encerrada' as const
  if (restantes <= 0) return 'lotada' as const
  if (restantes <= 3) return 'ultimas' as const
  return 'aberta' as const
}

export function turmaPublica(turma: Turma, { ocupadas, fila }: Ocupacao, inscricoesAbertas = true) {
  const vagasRestantes = Math.max(0, turma.capacidade - ocupadas)
  return {
    id: turma.id,
    codigo: turma.codigo,
    nome: turma.nome,
    semestre: turma.semestre,
    local: turma.local,
    dias: turma.dias,
    diasTexto: descreverDias(turma.dias),
    horaInicio: turma.horaInicio,
    horaFim: turma.horaFim,
    horarioTexto: descreverHorario(turma.horaInicio, turma.horaFim),
    capacidade: turma.capacidade,
    ocupadas,
    fila,
    vagasRestantes,
    situacao: situacao(vagasRestantes, inscricoesAbertas),
    ativa: turma.ativa,
  }
}

/** Ocupação de várias turmas em uma única consulta agregada (evita N+1). */
async function ocupacaoPorTurma(turmaIds: string[]) {
  const grupos = await prisma.inscricao.groupBy({
    by: ['turmaId', 'status'],
    where: { turmaId: { in: turmaIds }, status: { in: [...OCUPAM_VAGA, 'FILA'] } },
    _count: { _all: true },
  })
  const mapa = new Map<string, Ocupacao>(turmaIds.map((id) => [id, { ocupadas: 0, fila: 0 }]))
  for (const grupo of grupos) {
    const item = mapa.get(grupo.turmaId)!
    if (grupo.status === 'FILA') item.fila += grupo._count._all
    else item.ocupadas += grupo._count._all
  }
  return mapa
}

const incluirTurmasAtivas = { turmas: { where: { ativa: true }, orderBy: { nome: 'asc' as const } } }

/** RF-02.1 — catálogo público com vagas em tempo real (RF-02.5). */
export async function listar() {
  const modalidades = await prisma.modalidade.findMany({
    where: { ativa: true },
    include: incluirTurmasAtivas,
    orderBy: { nome: 'asc' },
  })
  const ocupacao = await ocupacaoPorTurma(modalidades.flatMap((m) => m.turmas.map((t) => t.id)))

  return modalidades.map((modalidade) => {
    const turmas = modalidade.turmas.map((turma) =>
      turmaPublica(turma, ocupacao.get(turma.id)!, modalidade.inscricoesAbertas),
    )
    const capacidade = turmas.reduce((total, turma) => total + turma.capacidade, 0)
    const ocupadas = turmas.reduce((total, turma) => total + turma.ocupadas, 0)
    return {
      id: modalidade.id,
      slug: modalidade.slug,
      nome: modalidade.nome,
      categoria: modalidade.categoria,
      descricao: modalidade.descricao,
      local: modalidade.local,
      instrutor: modalidade.instrutor,
      inscricoesAbertas: modalidade.inscricoesAbertas,
      capacidade,
      ocupadas,
      // Sem turmas cadastradas ainda: nem lotada nem aberta.
      situacao: turmas.length ? situacao(capacidade - ocupadas, modalidade.inscricoesAbertas) : ('breve' as const),
      turmas,
    }
  })
}

/** RF-02.3 — detalhe por slug. */
export async function detalhar(slug: string) {
  const modalidade = (await listar()).find((item) => item.slug === slug)
  if (!modalidade) throw naoEncontrado('Modalidade')
  return modalidade
}

function slugificar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * "Turma D" → "nat-d"; "Turma única" → "nat-unica". Se o código já existir
 * (outra modalidade com o mesmo prefixo), ganha um número: "nat-d-2".
 */
async function gerarCodigoTurma(slug: string, nome: string) {
  const base = `${slug.slice(0, 3)}-${slugificar(nome.replace(/^turma\s*/i, '')) || 'unica'}`
  let codigo = base
  for (let n = 2; await prisma.turma.findUnique({ where: { codigo } }); n++) codigo = `${base}-${n}`
  return codigo
}

/** Cadastro de modalidade (somente ADMIN). O slug vem do nome e precisa ser único. */
export async function criarModalidade(dados: CriarModalidadeInput, atorId: string, ip?: string) {
  const slug = slugificar(dados.nome).slice(0, 60)
  if (await prisma.modalidade.findUnique({ where: { slug } })) {
    throw new AppError(409, 'MODALIDADE_DUPLICADA', 'Já existe uma modalidade com este nome.', {
      nome: ['Escolha outro nome.'],
    })
  }
  const modalidade = await prisma.modalidade.create({ data: { ...dados, slug } })
  await registrarLog({
    usuarioId: atorId,
    acao: 'MODALIDADE_CRIADA',
    entidade: 'Modalidade',
    entidadeId: modalidade.id,
    detalhes: { slug, nome: dados.nome, categoria: dados.categoria },
    ip,
  })
  return detalhar(slug)
}

/**
 * Chave "Inscrições abertas" (e ativação) da modalidade. Fechada, novas
 * inscrições são recusadas; quem já está inscrito ou na fila não é afetado.
 */
export async function atualizarModalidade(slug: string, dados: AtualizarModalidadeInput, atorId: string, ip?: string) {
  const antes = await prisma.modalidade.findUnique({ where: { slug } })
  if (!antes) throw naoEncontrado('Modalidade')
  const modalidade = await prisma.modalidade.update({ where: { slug }, data: dados })
  await registrarLog({
    usuarioId: atorId,
    acao: 'MODALIDADE_ATUALIZADA',
    entidade: 'Modalidade',
    entidadeId: modalidade.id,
    detalhes: { antes: { inscricoesAbertas: antes.inscricoesAbertas, ativa: antes.ativa }, depois: dados },
    ip,
  })
  return {
    slug: modalidade.slug,
    nome: modalidade.nome,
    inscricoesAbertas: modalidade.inscricoesAbertas,
    ativa: modalidade.ativa,
  }
}

type Cliente = Prisma.TransactionClient | typeof prisma

/**
 * RF-02.4 — o mesmo local não pode ter duas turmas ativas no mesmo dia e
 * horário no semestre. Na edição, `ignorarId` tira a própria turma da busca.
 */
async function verificarConflitoDeEspaco(
  db: Cliente,
  faixa: FaixaHorario & { local: string; semestre: string },
  ignorarId?: string,
) {
  const mesmoLocal = await db.turma.findMany({
    where: {
      ativa: true,
      semestre: faixa.semestre,
      local: { equals: faixa.local, mode: 'insensitive' },
      ...(ignorarId ? { id: { not: ignorarId } } : {}),
    },
    include: { modalidade: true },
  })
  const choque = mesmoLocal.find((outra) => horariosConflitam(outra, faixa))
  if (choque) {
    throw new AppError(
      409,
      'CONFLITO_DE_ESPACO',
      `Horário já ocupado em ${faixa.local} por ${choque.modalidade.nome} · ${choque.nome} (${descreverDias(choque.dias)}, ${descreverHorario(choque.horaInicio, choque.horaFim)}).`,
      { horaInicio: ['Horário indisponível neste local.'] },
    )
  }
}

/**
 * Cadastro de turma (somente ADMIN). Além das validações de formato do
 * schema, aplica a regra de conflito de espaço (RF-02.4): o mesmo local não
 * pode ter duas turmas ativas no mesmo dia e horário no semestre.
 */
export async function criarTurma(slug: string, dados: CriarTurmaInput, atorId: string, ip?: string) {
  const modalidade = await prisma.modalidade.findUnique({ where: { slug } })
  if (!modalidade) throw naoEncontrado('Modalidade')

  const mesmoNome = await prisma.turma.findFirst({
    where: { modalidadeId: modalidade.id, nome: { equals: dados.nome, mode: 'insensitive' } },
  })
  if (mesmoNome) {
    throw new AppError(409, 'TURMA_DUPLICADA', 'Já existe uma turma com este nome nesta modalidade.', {
      nome: ['Escolha outro nome (ex.: Turma D).'],
    })
  }

  await verificarConflitoDeEspaco(prisma, dados)

  const codigo = await gerarCodigoTurma(slug, dados.nome)
  const turma = await prisma.turma.create({ data: { ...dados, codigo, modalidadeId: modalidade.id } })
  await registrarLog({
    usuarioId: atorId,
    acao: 'TURMA_CRIADA',
    entidade: 'Turma',
    entidadeId: turma.id,
    detalhes: { modalidade: slug, ...dados },
    ip,
  })
  return turmaPublica(turma, { ocupadas: 0, fila: 0 }, modalidade.inscricoesAbertas)
}

/**
 * Edição da turma (somente ADMIN): nome, local, dias, horário, capacidade e
 * ativação. Aumentar a capacidade promove automaticamente quem está na fila
 * (RN-01); reduzir abaixo das vagas já ocupadas é bloqueado. Mudar local,
 * dias ou horário passa de novo pela regra de conflito de espaço (RF-02.4).
 */
export async function atualizarTurma(id: string, dados: AtualizarTurmaInput, atorId: string, ip?: string) {
  const { turma, ocupacao, avisos, inscricoesAbertas } = await prisma.$transaction(async (tx) => {
    const travada = await travarTurma(tx, id)
    if (!travada) throw naoEncontrado('Turma')
    const { modalidade, ...antes } = travada

    const avisos = await expirarPromocoesVencidas(tx, id)
    const { ocupadas } = await contarOcupacao(tx, id)
    if (dados.capacidade !== undefined && dados.capacidade < ocupadas) {
      throw new AppError(409, 'CAPACIDADE_INSUFICIENTE', `A turma já tem ${ocupadas} vagas ocupadas.`, {
        capacidade: [`Mínimo de ${ocupadas} vagas.`],
      })
    }

    const depois = { ...antes, ...dados }
    if (depois.horaInicio >= depois.horaFim) {
      throw new AppError(400, 'HORARIO_INVALIDO', 'O horário de término deve ser depois do início.', {
        horaFim: ['O horário de término deve ser depois do início.'],
      })
    }
    if (dados.nome !== undefined && dados.nome.toLowerCase() !== antes.nome.toLowerCase()) {
      const mesmoNome = await tx.turma.findFirst({
        where: { modalidadeId: antes.modalidadeId, nome: { equals: dados.nome, mode: 'insensitive' }, id: { not: id } },
      })
      if (mesmoNome) {
        throw new AppError(409, 'TURMA_DUPLICADA', 'Já existe uma turma com este nome nesta modalidade.', {
          nome: ['Escolha outro nome.'],
        })
      }
    }
    const mudouFaixa = ['local', 'dias', 'horaInicio', 'horaFim', 'ativa'].some(
      (campo) => dados[campo as keyof AtualizarTurmaInput] !== undefined,
    )
    if (depois.ativa && mudouFaixa) await verificarConflitoDeEspaco(tx, depois, id)

    const turma = await tx.turma.update({ where: { id }, data: dados })
    avisos.push(...(await promoverDaFila(tx, id)))
    const alterados = Object.keys(dados) as (keyof AtualizarTurmaInput)[]
    await registrarLog(
      {
        usuarioId: atorId,
        acao: 'TURMA_ATUALIZADA',
        entidade: 'Turma',
        entidadeId: id,
        detalhes: { antes: Object.fromEntries(alterados.map((campo) => [campo, antes[campo]])), depois: dados },
        ip,
      },
      tx,
    )
    return { turma, ocupacao: await contarOcupacao(tx, id), avisos, inscricoesAbertas: modalidade.inscricoesAbertas }
  })

  await enviarAvisos(avisos)
  return turmaPublica(turma, ocupacao, inscricoesAbertas)
}
