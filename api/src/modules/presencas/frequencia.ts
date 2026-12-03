import type { Inscricao, Modalidade, Turma, Usuario } from '../../generated/prisma/client.js'
import { registrarLog } from '../../lib/auditoria.js'
import { agoraLocal, deData } from '../../lib/calendario.js'
import type { Email } from '../../lib/email.js'
import { prisma, type Tx } from '../../lib/prisma.js'

/**
 * Frequência e regra de desligamento (RF-05.4, RF-11.4, RN-07).
 *
 * frequência = presenças / (presenças + faltas). Faltas justificadas ficam
 * fora da conta: não ajudam nem prejudicam (RF-11.3).
 */
export const FREQUENCIA_MINIMA = 75
/** Abaixo deste número de chamadas a frequência ainda não é avaliada (evita alerta na 1ª falta). */
export const MINIMO_DE_REGISTROS = 4

export async function resumoFrequencia(cliente: Tx | typeof prisma, usuarioId: string, turmaId: string) {
  const grupos = await cliente.presenca.groupBy({
    by: ['status'],
    where: { usuarioId, encontro: { turmaId } },
    _count: { _all: true },
  })
  const contar = (status: string) => grupos.find((grupo) => grupo.status === status)?._count._all ?? 0
  const presentes = contar('PRESENTE')
  const faltas = contar('FALTA')
  const justificadas = contar('JUSTIFICADA')
  const base = presentes + faltas
  const percentual = base ? Math.round((presentes / base) * 100) : null
  return {
    presentes,
    faltas,
    justificadas,
    registros: presentes + faltas + justificadas,
    percentual,
    abaixoDoMinimo: percentual !== null && base >= MINIMO_DE_REGISTROS && percentual < FREQUENCIA_MINIMA,
  }
}

type InscricaoParaRegra = Inscricao & { usuario: Usuario; turma: Turma & { modalidade: Modalidade } }

/**
 * RN-07, aplicada depois de cada chamada:
 * - frequência ok → remove um alerta antigo, se houver;
 * - abaixo de 75% pela 1ª vez → alerta (e-mail + data em alerta_frequencia_em);
 * - ainda abaixo numa chamada de encontro POSTERIOR ao alerta → desligamento:
 *   a inscrição é cancelada e a vaga vai para a fila (quem chama roda promoverDaFila).
 */
export async function aplicarRegraFrequencia(tx: Tx, inscricao: InscricaoParaRegra, dataEncontro: string, atorId?: string) {
  const resumo = await resumoFrequencia(tx, inscricao.usuarioId, inscricao.turmaId)
  const nomeTurma = `${inscricao.turma.modalidade.nome} · ${inscricao.turma.nome}`
  const primeiroNome = inscricao.usuario.nome.split(' ')[0]
  const avisos: Email[] = []

  if (!resumo.abaixoDoMinimo) {
    if (inscricao.alertaFrequenciaEm) {
      await tx.inscricao.update({ where: { id: inscricao.id }, data: { alertaFrequenciaEm: null } })
    }
    return { acao: null, avisos, resumo }
  }

  if (!inscricao.alertaFrequenciaEm) {
    await tx.inscricao.update({ where: { id: inscricao.id }, data: { alertaFrequenciaEm: new Date() } })
    await registrarLog(
      {
        usuarioId: atorId,
        acao: 'FREQUENCIA_ALERTA',
        entidade: 'Inscricao',
        entidadeId: inscricao.id,
        detalhes: { aluno: inscricao.usuarioId, percentual: resumo.percentual },
      },
      tx,
    )
    avisos.push({
      para: inscricao.usuario.email,
      assunto: `IF Esportes — frequência abaixo de ${FREQUENCIA_MINIMA}% em ${inscricao.turma.modalidade.nome}`,
      texto: [
        `Olá, ${primeiroNome}!`,
        '',
        `Sua frequência em ${nomeTurma} está em ${resumo.percentual}%, abaixo do mínimo de ${FREQUENCIA_MINIMA}%.`,
        'Se continuar abaixo na próxima chamada, a vaga será liberada para a fila de espera (RN-07).',
        'Teve um motivo para faltar? Envie a justificativa em "Presença" no app.',
      ].join('\n'),
    })
    return { acao: 'alerta' as const, avisos, resumo }
  }

  // "Mantendo-se": só desliga se o encontro é de um dia posterior ao do alerta.
  const diaDoAlerta = agoraLocal(inscricao.alertaFrequenciaEm).data
  if (dataEncontro <= diaDoAlerta) return { acao: null, avisos, resumo }

  await tx.inscricao.update({
    where: { id: inscricao.id },
    data: {
      status: 'CANCELADA',
      canceladaEm: new Date(),
      motivoCancelamento: `Desligado por frequência abaixo de ${FREQUENCIA_MINIMA}% (RN-07).`,
    },
  })
  await registrarLog(
    {
      usuarioId: atorId,
      acao: 'FREQUENCIA_DESLIGAMENTO',
      entidade: 'Inscricao',
      entidadeId: inscricao.id,
      detalhes: { aluno: inscricao.usuarioId, percentual: resumo.percentual, alertadoEm: deData(inscricao.alertaFrequenciaEm) },
    },
    tx,
  )
  avisos.push({
    para: inscricao.usuario.email,
    assunto: `IF Esportes — vaga em ${inscricao.turma.modalidade.nome} encerrada`,
    texto: [
      `Olá, ${primeiroNome}.`,
      '',
      `Sua frequência em ${nomeTurma} continuou abaixo de ${FREQUENCIA_MINIMA}% (${resumo.percentual}%) após o alerta,`,
      'e a vaga foi liberada para a fila de espera, conforme o regulamento (RN-07).',
      'Você pode se inscrever novamente quando houver vaga.',
    ].join('\n'),
  })
  return { acao: 'desligado' as const, avisos, resumo }
}
