import type { Inscricao, Modalidade, Turma } from '../../generated/prisma/client.js'
import type { Papel, StatusInscricao } from '../../generated/prisma/enums.js'
import { registrarLog } from '../../lib/auditoria.js'
import { minutosAteProximoEncontro } from '../../lib/calendario.js'
import type { Email } from '../../lib/email.js'
import { AppError, naoEncontrado, semPermissao } from '../../lib/erros.js'
import { descreverDias, descreverHorario, horariosConflitam } from '../../lib/horario.js'
import { prisma, type Tx } from '../../lib/prisma.js'
import { turmaPublica } from '../modalidades/modalidades.service.js'
import { resumoFrequencia } from '../presencas/frequencia.js'
import {
  contarOcupacao,
  enviarAvisos,
  expirarPromocoesVencidas,
  OCUPAM_VAGA,
  posicaoNaFila,
  promoverDaFila,
  travarTurma,
  VIVAS,
} from './vagas.js'

type InscricaoCompleta = Inscricao & { turma: Turma & { modalidade: Modalidade } }

/** Protocolo exibido ao aluno (RF-03.1): AAAA.S-MOD-0001. */
export function protocolo(inscricao: InscricaoCompleta) {
  const prefixo = inscricao.turma.modalidade.slug.slice(0, 3).toUpperCase()
  return `${inscricao.turma.semestre}-${prefixo}-${String(inscricao.numero).padStart(4, '0')}`
}

/** RF-03.5 — cancelamento de vaga homologada precisa de 24h de antecedência do próximo encontro. */
export const ANTECEDENCIA_CANCELAMENTO_HORAS = 24

async function inscricaoPublica(tx: Tx, inscricao: InscricaoCompleta) {
  const [ocupacao, frequencia] = await Promise.all([
    contarOcupacao(tx, inscricao.turmaId),
    resumoFrequencia(tx, inscricao.usuarioId, inscricao.turmaId),
  ])
  return {
    id: inscricao.id,
    protocolo: protocolo(inscricao),
    status: inscricao.status,
    posicaoFila: inscricao.status === 'FILA' ? await posicaoNaFila(tx, inscricao.turmaId, inscricao.numero) : null,
    prazoConfirmacao: inscricao.prazoConfirmacao,
    homologadaEm: inscricao.homologadaEm,
    canceladaEm: inscricao.canceladaEm,
    motivoCancelamento: inscricao.motivoCancelamento,
    frequencia,
    alertaFrequencia: Boolean(inscricao.alertaFrequenciaEm),
    criadoEm: inscricao.criadoEm,
    modalidade: { slug: inscricao.turma.modalidade.slug, nome: inscricao.turma.modalidade.nome },
    turma: turmaPublica(inscricao.turma, ocupacao, inscricao.turma.modalidade.inscricoesAbertas),
  }
}

const incluirTurma = { turma: { include: { modalidade: true } } } as const

/**
 * Funcionalidade principal — solicitar vaga em uma turma (RF-03.1 a RF-03.4).
 *
 * Tudo roda em UMA transação, com as linhas do aluno e da turma travadas
 * (SELECT … FOR UPDATE). Assim, se dois alunos disputam a última vaga ao
 * mesmo tempo, o segundo espera o primeiro terminar e já enxerga a turma
 * lotada — vai para a fila em vez de estourar a capacidade.
 *
 * Ordem das regras:
 *  1. turma existe e está ativa, e a modalidade está com inscrições abertas;
 *  2. o aluno não tem inscrição viva na mesma modalidade;
 *  3. RN-02: nenhuma inscrição viva do aluno no mesmo semestre colide em dia + horário;
 *  4. RN-01: com vaga → PENDENTE (aguarda homologação); sem vaga → FILA com posição.
 */
export async function solicitar(usuarioId: string, turmaId: string, ip?: string) {
  const { resultado, avisos } = await prisma.$transaction(async (tx) => {
    // Ordem fixa dos locks (usuário → turma) evita deadlock entre requisições.
    await tx.$queryRaw`SELECT id FROM usuarios WHERE id = ${usuarioId}::uuid FOR UPDATE`
    const turma = await travarTurma(tx, turmaId)
    if (!turma || !turma.ativa || !turma.modalidade.ativa) throw naoEncontrado('Turma')
    if (!turma.modalidade.inscricoesAbertas) {
      throw new AppError(409, 'INSCRICOES_ENCERRADAS', `As inscrições de ${turma.modalidade.nome} estão encerradas pela coordenação.`)
    }

    const avisos = await expirarPromocoesVencidas(tx, turmaId)

    const minhas = await tx.inscricao.findMany({
      where: { usuarioId, status: { in: VIVAS } },
      include: incluirTurma,
    })

    const mesmaModalidade = minhas.find((item) => item.turma.modalidadeId === turma.modalidadeId)
    if (mesmaModalidade) {
      throw new AppError(
        409,
        'JA_INSCRITO',
        `Você já tem uma inscrição em ${turma.modalidade.nome} (${mesmaModalidade.turma.nome}, ${rotuloStatus(mesmaModalidade.status)}).`,
      )
    }

    // RN-02 — conflito de dia e horário.
    const conflito = minhas.find(
      (item) => item.turma.semestre === turma.semestre && horariosConflitam(item.turma, turma),
    )
    if (conflito) {
      throw new AppError(
        409,
        'CONFLITO_DE_HORARIO',
        `Conflito de horário com ${conflito.turma.modalidade.nome} · ${conflito.turma.nome} ` +
          `(${descreverDias(conflito.turma.dias)}, ${descreverHorario(conflito.turma.horaInicio, conflito.turma.horaFim)}).`,
      )
    }

    // RN-01 — limite de vagas e fila de espera.
    const { ocupadas } = await contarOcupacao(tx, turmaId)
    const status: StatusInscricao = ocupadas < turma.capacidade ? 'PENDENTE' : 'FILA'

    const inscricao = await tx.inscricao.create({
      data: { usuarioId, turmaId, status, aceiteRegulamentoEm: new Date() },
      include: incluirTurma,
    })
    await registrarLog(
      {
        usuarioId,
        acao: status === 'FILA' ? 'INSCRICAO_NA_FILA' : 'INSCRICAO_SOLICITADA',
        entidade: 'Inscricao',
        entidadeId: inscricao.id,
        detalhes: { turma: turma.codigo, ocupadasAntes: ocupadas, capacidade: turma.capacidade },
        ip,
      },
      tx,
    )
    return { resultado: await inscricaoPublica(tx, inscricao), avisos }
  })

  await enviarAvisos(avisos)
  return resultado
}

function rotuloStatus(status: StatusInscricao) {
  return { PENDENTE: 'pendente', ATIVA: 'ativa', FILA: 'na fila', CONCLUIDA: 'concluída', CANCELADA: 'cancelada' }[status]
}

/** RF-03.6 — inscrições do aluno logado, mais recentes primeiro. */
export async function listarMinhas(usuarioId: string) {
  const inscricoes = await prisma.inscricao.findMany({
    where: { usuarioId },
    include: incluirTurma,
    orderBy: { criadoEm: 'desc' },
  })
  return Promise.all(inscricoes.map((item) => inscricaoPublica(prisma, item)))
}

/** Executa uma mudança de status com a turma travada e envia os avisos após o commit. */
async function comTurmaTravada<T>(inscricaoId: string, operacao: (tx: Tx, inscricao: InscricaoCompleta) => Promise<T>) {
  const { resultado, avisos } = await prisma.$transaction(async (tx) => {
    const previa = await tx.inscricao.findUnique({ where: { id: inscricaoId }, select: { turmaId: true } })
    if (!previa) throw naoEncontrado('Inscrição')
    await travarTurma(tx, previa.turmaId)

    const avisos: Email[] = await expirarPromocoesVencidas(tx, previa.turmaId)
    const inscricao = await tx.inscricao.findUniqueOrThrow({ where: { id: inscricaoId }, include: incluirTurma })
    const resultado = await operacao(tx, inscricao)
    avisos.push(...(await promoverDaFila(tx, previa.turmaId)))
    return { resultado, avisos }
  })
  await enviarAvisos(avisos)
  return resultado
}

/**
 * RF-03.5 — cancelar. O próprio aluno cancela a sua; a coordenação (ADMIN)
 * pode cancelar qualquer uma. Se a inscrição ocupava vaga, o primeiro da fila
 * é promovido automaticamente (RN-01).
 */
export async function cancelar(
  ator: { id: string; papel: Papel },
  inscricaoId: string,
  motivo: string | undefined,
  ip?: string,
) {
  return comTurmaTravada(inscricaoId, async (tx, inscricao) => {
    if (inscricao.usuarioId !== ator.id && ator.papel !== 'ADMIN') throw semPermissao()
    if (!VIVAS.includes(inscricao.status)) {
      throw new AppError(409, 'STATUS_INVALIDO', `Esta inscrição já está ${rotuloStatus(inscricao.status)}.`)
    }
    // RF-03.5: o aluno não cancela vaga homologada em cima da hora (a coordenação pode).
    if (inscricao.status === 'ATIVA' && ator.papel !== 'ADMIN') {
      const faltam = minutosAteProximoEncontro(inscricao.turma)
      if (faltam !== null && faltam < ANTECEDENCIA_CANCELAMENTO_HORAS * 60) {
        throw new AppError(
          409,
          'CANCELAMENTO_FORA_DO_PRAZO',
          `O cancelamento precisa de ${ANTECEDENCIA_CANCELAMENTO_HORAS}h de antecedência do próximo treino. Fale com a coordenação.`,
        )
      }
    }

    const atualizada = await tx.inscricao.update({
      where: { id: inscricao.id },
      data: { status: 'CANCELADA', canceladaEm: new Date(), motivoCancelamento: motivo ?? null, prazoConfirmacao: null },
      include: incluirTurma,
    })
    await registrarLog(
      {
        usuarioId: ator.id,
        acao: 'INSCRICAO_CANCELADA',
        entidade: 'Inscricao',
        entidadeId: inscricao.id,
        detalhes: { statusAnterior: inscricao.status, liberouVaga: OCUPAM_VAGA.includes(inscricao.status), motivo: motivo ?? null },
        ip,
      },
      tx,
    )
    return inscricaoPublica(tx, atualizada)
  })
}

/** RN-01 — o aluno promovido da fila confirma a vaga dentro do prazo. */
export async function confirmarVaga(usuarioId: string, inscricaoId: string, ip?: string) {
  return comTurmaTravada(inscricaoId, async (tx, inscricao) => {
    if (inscricao.usuarioId !== usuarioId) throw semPermissao()
    if (inscricao.status === 'CANCELADA' && inscricao.motivoCancelamento?.includes('Prazo')) {
      throw new AppError(409, 'PRAZO_EXPIRADO', 'O prazo para confirmar esta vaga terminou.')
    }
    if (inscricao.status !== 'PENDENTE' || !inscricao.prazoConfirmacao) {
      throw new AppError(409, 'STATUS_INVALIDO', 'Esta inscrição não aguarda confirmação.')
    }

    const atualizada = await tx.inscricao.update({
      where: { id: inscricao.id },
      data: { prazoConfirmacao: null },
      include: incluirTurma,
    })
    await registrarLog(
      { usuarioId, acao: 'VAGA_CONFIRMADA', entidade: 'Inscricao', entidadeId: inscricao.id, ip },
      tx,
    )
    return inscricaoPublica(tx, atualizada)
  })
}

/** Homologação pela coordenação/atlética: PENDENTE → ATIVA. */
export async function homologar(atorId: string, inscricaoId: string, ip?: string) {
  return comTurmaTravada(inscricaoId, async (tx, inscricao) => {
    if (inscricao.status !== 'PENDENTE') {
      throw new AppError(409, 'STATUS_INVALIDO', `Só inscrições pendentes podem ser homologadas (atual: ${rotuloStatus(inscricao.status)}).`)
    }
    if (inscricao.prazoConfirmacao) {
      throw new AppError(409, 'AGUARDANDO_CONFIRMACAO', 'O aluno ainda precisa confirmar a vaga recebida da fila.')
    }

    const atualizada = await tx.inscricao.update({
      where: { id: inscricao.id },
      data: { status: 'ATIVA', homologadaEm: new Date(), homologadaPorId: atorId },
      include: incluirTurma,
    })
    await registrarLog(
      { usuarioId: atorId, acao: 'INSCRICAO_HOMOLOGADA', entidade: 'Inscricao', entidadeId: inscricao.id, ip },
      tx,
    )
    return inscricaoPublica(tx, atualizada)
  })
}

/** Lista para a gestão (ADMIN/ATLETICA). Expõe só nome e matrícula do aluno (minimização, LGPD). */
export async function listarParaGestao(filtro: { status?: StatusInscricao; turmaId?: string }) {
  const inscricoes = await prisma.inscricao.findMany({
    where: { status: filtro.status, turmaId: filtro.turmaId },
    include: { ...incluirTurma, usuario: { select: { nome: true, matricula: true } } },
    orderBy: { numero: 'asc' },
    take: 200,
  })
  return Promise.all(
    inscricoes.map(async (item) => ({ ...(await inscricaoPublica(prisma, item)), aluno: item.usuario })),
  )
}
