import { registrarLog } from '../../lib/auditoria.js'
import { agoraLocal, deData, diaDaSemana, paraData } from '../../lib/calendario.js'
import type { Email } from '../../lib/email.js'
import { AppError, naoEncontrado, semPermissao } from '../../lib/erros.js'
import { descreverDias, descreverHorario } from '../../lib/horario.js'
import { prisma } from '../../lib/prisma.js'
import { minutos } from '../../lib/validadores.js'
import { enviarAvisos, expirarPromocoesVencidas, promoverDaFila, travarTurma } from '../inscricoes/vagas.js'
import { aplicarRegraFrequencia, FREQUENCIA_MINIMA, MINIMO_DE_REGISTROS, resumoFrequencia } from './frequencia.js'

/** O check-in abre 30 min antes do início e fecha no fim do treino (RF-11.1). */
export const ANTECEDENCIA_CHECKIN_MIN = 30

type JanelaCheckin = 'aguardando' | 'aberta' | 'encerrada' | 'sem-aula-hoje'

function janelaDeCheckin(turma: { dias: string[]; horaInicio: string; horaFim: string }, instante = new Date()): JanelaCheckin {
  const agora = agoraLocal(instante)
  if (!turma.dias.includes(agora.diaSemana)) return 'sem-aula-hoje'
  const atual = minutos(agora.hora)
  if (atual < minutos(turma.horaInicio) - ANTECEDENCIA_CHECKIN_MIN) return 'aguardando'
  if (atual > minutos(turma.horaFim)) return 'encerrada'
  return 'aberta'
}

const incluirTurma = { turma: { include: { modalidade: true } } } as const

// ── Aluno ────────────────────────────────────────────────────────────────

/** Frequência e histórico do aluno em cada turma ativa, mais a situação do check-in de hoje. */
export async function minhasPresencas(usuarioId: string) {
  const hoje = agoraLocal().data
  const inscricoes = await prisma.inscricao.findMany({
    where: { usuarioId, status: 'ATIVA' },
    include: incluirTurma,
    orderBy: { criadoEm: 'asc' },
  })

  const turmas = await Promise.all(
    inscricoes.map(async (inscricao) => {
      const { turma } = inscricao
      const [frequencia, registros] = await Promise.all([
        resumoFrequencia(prisma, usuarioId, turma.id),
        prisma.presenca.findMany({
          where: { usuarioId, encontro: { turmaId: turma.id } },
          include: { encontro: true, registradaPor: { select: { nome: true } } },
          orderBy: { encontro: { data: 'desc' } },
          take: 30,
        }),
      ])
      const deHoje = registros.find((registro) => deData(registro.encontro.data) === hoje)
      return {
        inscricaoId: inscricao.id,
        turmaId: turma.id,
        modalidade: { slug: turma.modalidade.slug, nome: turma.modalidade.nome, instrutor: turma.modalidade.instrutor },
        turma: {
          nome: turma.nome,
          local: turma.local,
          diasTexto: descreverDias(turma.dias),
          horarioTexto: descreverHorario(turma.horaInicio, turma.horaFim),
          dias: turma.dias,
          horaInicio: turma.horaInicio,
          horaFim: turma.horaFim,
        },
        frequencia,
        alertaFrequencia: Boolean(inscricao.alertaFrequenciaEm),
        checkin: {
          janela: janelaDeCheckin(turma),
          feito: Boolean(deHoje),
          statusHoje: deHoje?.status ?? null,
        },
        registros: registros.map((registro) => ({
          id: registro.id,
          data: deData(registro.encontro.data),
          horaInicio: registro.encontro.horaInicio,
          status: registro.status,
          origem: registro.origem,
          justificativa: registro.justificativa,
          anexoUrl: registro.anexoUrl,
          registradaPor: registro.registradaPor?.nome ?? null,
        })),
      }
    }),
  )

  // Média simples das turmas que já têm frequência calculada.
  const percentuais = turmas.map((item) => item.frequencia.percentual).filter((valor): valor is number => valor !== null)
  const media = percentuais.length ? Math.round(percentuais.reduce((a, b) => a + b, 0) / percentuais.length) : null
  return { frequenciaMinima: FREQUENCIA_MINIMA, minimoDeRegistros: MINIMO_DE_REGISTROS, media, turmas }
}

/** RF-11.1 — o aluno confirma presença no treino de hoje, dentro da janela. */
export async function checkin(usuarioId: string, turmaId: string, ip?: string) {
  const inscricao = await prisma.inscricao.findFirst({ where: { usuarioId, turmaId, status: 'ATIVA' }, include: incluirTurma })
  if (!inscricao) throw new AppError(403, 'SEM_INSCRICAO_ATIVA', 'Você não tem inscrição homologada nesta turma.')

  const janela = janelaDeCheckin(inscricao.turma)
  if (janela !== 'aberta') {
    const mensagens: Record<Exclude<JanelaCheckin, 'aberta'>, string> = {
      'sem-aula-hoje': 'Esta turma não tem treino hoje.',
      aguardando: `O check-in abre ${ANTECEDENCIA_CHECKIN_MIN} min antes do treino (${inscricao.turma.horaInicio.replace(':', 'h')}).`,
      encerrada: 'O treino de hoje já terminou. Fale com a coordenação se precisar corrigir a chamada.',
    }
    throw new AppError(409, 'FORA_DA_JANELA', mensagens[janela])
  }

  const hoje = agoraLocal().data
  const encontro = await prisma.encontro.upsert({
    where: { turmaId_data: { turmaId, data: paraData(hoje) } },
    update: {},
    create: { turmaId, data: paraData(hoje), horaInicio: inscricao.turma.horaInicio, horaFim: inscricao.turma.horaFim },
  })
  const existente = await prisma.presenca.findUnique({ where: { encontroId_usuarioId: { encontroId: encontro.id, usuarioId } } })
  if (existente) throw new AppError(409, 'JA_REGISTRADO', 'Sua presença de hoje já está registrada.')

  const presenca = await prisma.presenca.create({
    data: { encontroId: encontro.id, usuarioId, status: 'PRESENTE', origem: 'CHECKIN', registradaPorId: usuarioId },
  })
  await registrarLog({ usuarioId, acao: 'CHECKIN', entidade: 'Presenca', entidadeId: presenca.id, ip })
  return { id: presenca.id, data: hoje, status: presenca.status }
}

/** RF-11.3 — o aluno justifica uma falta própria; justificada sai da conta da frequência. */
export async function justificarFalta(
  usuarioId: string,
  presencaId: string,
  dados: { justificativa: string; anexoUrl?: string },
  ip?: string,
) {
  const presenca = await prisma.presenca.findUnique({ where: { id: presencaId }, include: { encontro: true } })
  if (!presenca) throw naoEncontrado('Registro de presença')
  if (presenca.usuarioId !== usuarioId) throw semPermissao()
  if (presenca.status !== 'FALTA') throw new AppError(409, 'STATUS_INVALIDO', 'Só faltas podem ser justificadas.')

  const atualizada = await prisma.presenca.update({
    where: { id: presencaId },
    data: { status: 'JUSTIFICADA', justificativa: dados.justificativa, anexoUrl: dados.anexoUrl ?? null },
  })

  // A justificativa pode tirar o aluno da zona de risco: reavalia o alerta.
  const resumo = await resumoFrequencia(prisma, usuarioId, presenca.encontro.turmaId)
  if (!resumo.abaixoDoMinimo) {
    await prisma.inscricao.updateMany({
      where: { usuarioId, turmaId: presenca.encontro.turmaId, status: 'ATIVA', alertaFrequenciaEm: { not: null } },
      data: { alertaFrequenciaEm: null },
    })
  }
  await registrarLog({
    usuarioId,
    acao: 'FALTA_JUSTIFICADA',
    entidade: 'Presenca',
    entidadeId: presencaId,
    detalhes: { data: deData(presenca.encontro.data), comAnexo: Boolean(dados.anexoUrl) },
    ip,
  })
  return { id: atualizada.id, status: atualizada.status, frequencia: resumo }
}

// ── Coordenação (chamada) ────────────────────────────────────────────────

async function validarDataDaTurma(turmaId: string, data: string) {
  const turma = await prisma.turma.findUnique({ where: { id: turmaId }, include: { modalidade: true } })
  if (!turma) throw naoEncontrado('Turma')
  if (data > agoraLocal().data) {
    throw new AppError(400, 'DATA_FUTURA', 'Não é possível registrar chamada de um encontro futuro.', { data: ['Data futura.'] })
  }
  if (!turma.dias.includes(diaDaSemana(data))) {
    throw new AppError(400, 'SEM_AULA_NA_DATA', `${turma.modalidade.nome} · ${turma.nome} não tem aula nesse dia (${descreverDias(turma.dias)}).`, {
      data: ['A turma não tem aula nesse dia da semana.'],
    })
  }
  return turma
}

/** RF-11.2 — lista de chamada de um encontro: alunos com inscrição ativa e o que já foi registrado. */
export async function obterChamada(turmaId: string, data: string) {
  const turma = await validarDataDaTurma(turmaId, data)
  const [encontro, inscricoes] = await Promise.all([
    prisma.encontro.findUnique({ where: { turmaId_data: { turmaId, data: paraData(data) } }, include: { presencas: true } }),
    prisma.inscricao.findMany({
      where: { turmaId, status: 'ATIVA' },
      include: { usuario: { select: { id: true, nome: true, matricula: true } } },
      orderBy: { usuario: { nome: 'asc' } },
    }),
  ])

  const alunos = await Promise.all(
    inscricoes.map(async (inscricao) => {
      const registro = encontro?.presencas.find((presenca) => presenca.usuarioId === inscricao.usuarioId)
      return {
        usuarioId: inscricao.usuario.id,
        nome: inscricao.usuario.nome,
        matricula: inscricao.usuario.matricula,
        status: registro?.status ?? null,
        origem: registro?.origem ?? null,
        justificativa: registro?.justificativa ?? null,
        frequencia: await resumoFrequencia(prisma, inscricao.usuarioId, turmaId),
        alertaFrequencia: Boolean(inscricao.alertaFrequenciaEm),
      }
    }),
  )

  return {
    turma: {
      id: turma.id,
      nome: turma.nome,
      modalidade: turma.modalidade.nome,
      diasTexto: descreverDias(turma.dias),
      horarioTexto: descreverHorario(turma.horaInicio, turma.horaFim),
    },
    data,
    registrada: Boolean(encontro?.presencas.some((presenca) => presenca.origem === 'CHAMADA')),
    alunos,
  }
}

/**
 * Registra a chamada e aplica o RN-07 a cada aluno. Roda com a turma travada,
 * porque um desligamento libera vaga e promove a fila.
 */
export async function registrarChamada(
  atorId: string,
  turmaId: string,
  data: string,
  registros: { usuarioId: string; status: 'PRESENTE' | 'FALTA' }[],
  ip?: string,
) {
  await validarDataDaTurma(turmaId, data)

  const { resultado, avisos } = await prisma.$transaction(async (tx) => {
    const turma = await travarTurma(tx, turmaId)
    if (!turma) throw naoEncontrado('Turma')
    const avisos: Email[] = await expirarPromocoesVencidas(tx, turmaId)

    const ativas = await tx.inscricao.findMany({
      where: { turmaId, status: 'ATIVA' },
      include: { usuario: true, ...incluirTurma },
    })
    const porAluno = new Map(ativas.map((inscricao) => [inscricao.usuarioId, inscricao]))
    const fora = registros.filter((registro) => !porAluno.has(registro.usuarioId))
    if (fora.length) {
      throw new AppError(400, 'ALUNO_FORA_DA_TURMA', 'A chamada inclui aluno sem inscrição ativa nesta turma.')
    }

    const encontro = await tx.encontro.upsert({
      where: { turmaId_data: { turmaId, data: paraData(data) } },
      update: {},
      create: { turmaId, data: paraData(data), horaInicio: turma.horaInicio, horaFim: turma.horaFim },
    })

    for (const registro of registros) {
      const existente = await tx.presenca.findUnique({
        where: { encontroId_usuarioId: { encontroId: encontro.id, usuarioId: registro.usuarioId } },
      })
      // Falta já justificada pelo aluno não é sobrescrita por "falta" na chamada.
      if (existente?.status === 'JUSTIFICADA' && registro.status === 'FALTA') continue
      await tx.presenca.upsert({
        where: { encontroId_usuarioId: { encontroId: encontro.id, usuarioId: registro.usuarioId } },
        update: { status: registro.status, origem: 'CHAMADA', registradaPorId: atorId, justificativa: null, anexoUrl: null },
        create: { encontroId: encontro.id, usuarioId: registro.usuarioId, status: registro.status, origem: 'CHAMADA', registradaPorId: atorId },
      })
    }

    const alertas: string[] = []
    const desligados: string[] = []
    for (const registro of registros) {
      const inscricao = porAluno.get(registro.usuarioId)!
      const regra = await aplicarRegraFrequencia(tx, inscricao, data, atorId)
      avisos.push(...regra.avisos)
      if (regra.acao === 'alerta') alertas.push(inscricao.usuario.nome)
      if (regra.acao === 'desligado') desligados.push(inscricao.usuario.nome)
    }
    const promovidos = await promoverDaFila(tx, turmaId)
    avisos.push(...promovidos)

    const presentes = registros.filter((registro) => registro.status === 'PRESENTE').length
    await registrarLog(
      {
        usuarioId: atorId,
        acao: 'CHAMADA_REGISTRADA',
        entidade: 'Encontro',
        entidadeId: encontro.id,
        detalhes: { turma: turma.codigo, data, presentes, faltas: registros.length - presentes, alertas, desligados },
        ip,
      },
      tx,
    )
    return {
      resultado: { data, presentes, faltas: registros.length - presentes, alertas, desligados, promovidosDaFila: promovidos.length },
      avisos,
    }
  })

  await enviarAvisos(avisos)
  return resultado
}
