import type { Turma } from '../../generated/prisma/client.js'
import { registrarLog } from '../../lib/auditoria.js'
import { AppError, naoEncontrado } from '../../lib/erros.js'
import { descreverDias, descreverHorario, horariosConflitam } from '../../lib/horario.js'
import { prisma } from '../../lib/prisma.js'
import {
  contarOcupacao,
  enviarAvisos,
  expirarPromocoesVencidas,
  OCUPAM_VAGA,
  promoverDaFila,
  travarTurma,
} from '../inscricoes/vagas.js'
import type { AtualizarTurmaInput, CriarTurmaInput } from './modalidades.schemas.js'

type Ocupacao = { ocupadas: number; fila: number }

/** Situação exibida no catálogo (mesmos rótulos do protótipo). */
function situacao(restantes: number) {
  if (restantes <= 0) return 'lotada' as const
  if (restantes <= 3) return 'ultimas' as const
  return 'aberta' as const
}

export function turmaPublica(turma: Turma, { ocupadas, fila }: Ocupacao) {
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
    situacao: situacao(vagasRestantes),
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
    const turmas = modalidade.turmas.map((turma) => turmaPublica(turma, ocupacao.get(turma.id)!))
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
      capacidade,
      ocupadas,
      situacao: situacao(capacidade - ocupadas),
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

/** "Turma D" → "nat-d"; "Turma única" → "nat-unica". */
function gerarCodigoTurma(slug: string, nome: string) {
  const sufixo =
    nome
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/^turma\s*/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'unica'
  return `${slug.slice(0, 3)}-${sufixo}`
}

/**
 * Cadastro de turma (somente ADMIN). Além das validações de formato do
 * schema, aplica a regra de conflito de espaço (RF-02.4): o mesmo local não
 * pode ter duas turmas ativas no mesmo dia e horário no semestre.
 */
export async function criarTurma(slug: string, dados: CriarTurmaInput, atorId: string, ip?: string) {
  const modalidade = await prisma.modalidade.findUnique({ where: { slug } })
  if (!modalidade) throw naoEncontrado('Modalidade')

  const codigo = gerarCodigoTurma(slug, dados.nome)
  if (await prisma.turma.findUnique({ where: { codigo } })) {
    throw new AppError(409, 'TURMA_DUPLICADA', 'Já existe uma turma com este nome nesta modalidade.', {
      nome: ['Escolha outro nome (ex.: Turma D).'],
    })
  }

  const mesmoLocal = await prisma.turma.findMany({
    where: { ativa: true, semestre: dados.semestre, local: { equals: dados.local, mode: 'insensitive' } },
    include: { modalidade: true },
  })
  const choque = mesmoLocal.find((outra) => horariosConflitam(outra, dados))
  if (choque) {
    throw new AppError(
      409,
      'CONFLITO_DE_ESPACO',
      `Horário já ocupado em ${dados.local} por ${choque.modalidade.nome} · ${choque.nome} (${descreverDias(choque.dias)}, ${descreverHorario(choque.horaInicio, choque.horaFim)}).`,
      { horaInicio: ['Horário indisponível neste local.'] },
    )
  }

  const turma = await prisma.turma.create({ data: { ...dados, codigo, modalidadeId: modalidade.id } })
  await registrarLog({
    usuarioId: atorId,
    acao: 'TURMA_CRIADA',
    entidade: 'Turma',
    entidadeId: turma.id,
    detalhes: { modalidade: slug, ...dados },
    ip,
  })
  return turmaPublica(turma, { ocupadas: 0, fila: 0 })
}

/**
 * Ajuste de capacidade / ativação (somente ADMIN). Aumentar a capacidade
 * promove automaticamente quem está na fila (RN-01); reduzir abaixo das
 * vagas já ocupadas é bloqueado.
 */
export async function atualizarTurma(id: string, dados: AtualizarTurmaInput, atorId: string, ip?: string) {
  const { turma, ocupacao, avisos } = await prisma.$transaction(async (tx) => {
    const antes = await travarTurma(tx, id)
    if (!antes) throw naoEncontrado('Turma')

    const avisos = await expirarPromocoesVencidas(tx, id)
    const { ocupadas } = await contarOcupacao(tx, id)
    if (dados.capacidade !== undefined && dados.capacidade < ocupadas) {
      throw new AppError(409, 'CAPACIDADE_INSUFICIENTE', `A turma já tem ${ocupadas} vagas ocupadas.`, {
        capacidade: [`Mínimo de ${ocupadas} vagas.`],
      })
    }

    const turma = await tx.turma.update({ where: { id }, data: dados })
    avisos.push(...(await promoverDaFila(tx, id)))
    await registrarLog(
      {
        usuarioId: atorId,
        acao: 'TURMA_ATUALIZADA',
        entidade: 'Turma',
        entidadeId: id,
        detalhes: { antes: { capacidade: antes.capacidade, ativa: antes.ativa }, depois: dados },
        ip,
      },
      tx,
    )
    return { turma, ocupacao: await contarOcupacao(tx, id), avisos }
  })

  await enviarAvisos(avisos)
  return turmaPublica(turma, ocupacao)
}
