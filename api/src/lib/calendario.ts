import type { DiaSemana } from '../generated/prisma/enums.js'
import type { FaixaHorario } from './horario.js'
import { minutos } from './validadores.js'

/**
 * Datas e horas no fuso do campus. O servidor pode rodar em UTC, mas
 * "hoje", "agora" e o dia da semana das aulas são sempre os de Maceió.
 */
const FUSO = 'America/Maceio'
const DIAS: DiaSemana[] = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']
const SIGLA_EN: Record<string, DiaSemana> = { Sun: 'DOM', Mon: 'SEG', Tue: 'TER', Wed: 'QUA', Thu: 'QUI', Fri: 'SEX', Sat: 'SAB' }

const formatador = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  weekday: 'short',
})

/** Agora no fuso do campus: data "AAAA-MM-DD", hora "HH:MM" e dia da semana. */
export function agoraLocal(instante = new Date()) {
  const partes = Object.fromEntries(formatador.formatToParts(instante).map((parte) => [parte.type, parte.value]))
  return {
    data: `${partes.year}-${partes.month}-${partes.day}`,
    hora: `${partes.hour}:${partes.minute}`,
    diaSemana: SIGLA_EN[partes.weekday],
  }
}

/** "AAAA-MM-DD" → Date à meia-noite UTC (formato das colunas DATE do Prisma). */
export function paraData(data: string) {
  return new Date(`${data}T00:00:00Z`)
}

/** Date de coluna DATE → "AAAA-MM-DD". */
export function deData(data: Date) {
  return data.toISOString().slice(0, 10)
}

export function diaDaSemana(data: string): DiaSemana {
  return DIAS[paraData(data).getUTCDay()]
}

export function somarDias(data: string, dias: number) {
  const base = paraData(data)
  base.setUTCDate(base.getUTCDate() + dias)
  return deData(base)
}

/**
 * Minutos até o início do próximo encontro da turma (a partir de agora), ou
 * null se a turma não tem dias. Usado na regra de 24h do cancelamento.
 */
export function minutosAteProximoEncontro(turma: FaixaHorario, instante = new Date()) {
  const agora = agoraLocal(instante)
  for (let emDias = 0; emDias <= 7; emDias++) {
    const dia = diaDaSemana(somarDias(agora.data, emDias))
    if (!turma.dias.includes(dia)) continue
    if (emDias === 0 && turma.horaInicio <= agora.hora) continue
    return emDias * 1440 + minutos(turma.horaInicio) - minutos(agora.hora)
  }
  return null
}

/** Datas (mais recentes primeiro) em que a turma teve aula nos últimos `dias` dias, incluindo hoje. */
export function encontrosPassados(turma: FaixaHorario, dias: number, instante = new Date()) {
  const hoje = agoraLocal(instante).data
  const datas: string[] = []
  for (let atras = 0; atras <= dias; atras++) {
    const data = somarDias(hoje, -atras)
    if (turma.dias.includes(diaDaSemana(data))) datas.push(data)
  }
  return datas
}
