import type { DiaSemana } from '../generated/prisma/enums.js'
import { minutos } from './validadores.js'

export type FaixaHorario = { dias: DiaSemana[]; horaInicio: string; horaFim: string }

const ORDEM_DIAS: DiaSemana[] = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']
const NOME_DIA: Record<DiaSemana, string> = {
  DOM: 'Domingo',
  SEG: 'Segunda',
  TER: 'Terça',
  QUA: 'Quarta',
  QUI: 'Quinta',
  SEX: 'Sexta',
  SAB: 'Sábado',
}

/**
 * RN-02 — duas faixas conflitam quando têm pelo menos um dia em comum e os
 * intervalos [início, fim) se sobrepõem. Encostar (uma termina 18:00, outra
 * começa 18:00) não é conflito.
 */
export function horariosConflitam(a: FaixaHorario, b: FaixaHorario) {
  const diaEmComum = a.dias.some((dia) => b.dias.includes(dia))
  if (!diaEmComum) return false
  return minutos(a.horaInicio) < minutos(b.horaFim) && minutos(b.horaInicio) < minutos(a.horaFim)
}

/** ["TER","QUI"] → "Terça e quinta" (mesmo formato do protótipo). */
export function descreverDias(dias: DiaSemana[]) {
  const nomes = [...dias].sort((a, b) => ORDEM_DIAS.indexOf(a) - ORDEM_DIAS.indexOf(b)).map((dia) => NOME_DIA[dia])
  if (nomes.length <= 1) return nomes.join('')
  const texto = `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)!.toLowerCase()}`
  return texto.charAt(0) + texto.slice(1).toLowerCase()
}

/** "07:00","08:00" → "07h00 – 08h00". */
export function descreverHorario(horaInicio: string, horaFim: string) {
  return `${horaInicio.replace(':', 'h')} – ${horaFim.replace(':', 'h')}`
}
