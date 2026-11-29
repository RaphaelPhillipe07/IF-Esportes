import { describe, expect, it } from 'vitest'
import { descreverDias, horariosConflitam } from '../src/lib/horario.js'
import { cpfValido, emailInstitucional } from '../src/lib/validadores.js'

describe('validadores', () => {
  it('aceita CPF com dígitos verificadores corretos, com ou sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true)
    expect(cpfValido('52998224725')).toBe(true)
  })

  it('recusa CPF com dígito errado, tamanho errado ou dígitos repetidos', () => {
    expect(cpfValido('529.982.247-24')).toBe(false)
    expect(cpfValido('1234567890')).toBe(false)
    expect(cpfValido('111.111.111-11')).toBe(false)
  })

  it('só aceita e-mails institucionais do IFAL', () => {
    expect(emailInstitucional('Fulano@Aluno.IFAL.edu.br')).toBe(true)
    expect(emailInstitucional('servidor@ifal.edu.br')).toBe(true)
    expect(emailInstitucional('fulano@gmail.com')).toBe(false)
    expect(emailInstitucional('fulano@ifal.edu.br.exemplo.com')).toBe(false)
  })
})

describe('RN-02 — conflito de horário', () => {
  const volei = { dias: ['SEG', 'QUA'] as const, horaInicio: '17:00', horaFim: '19:00' }

  it('conflita quando há dia em comum e os horários se sobrepõem', () => {
    expect(horariosConflitam({ ...volei, dias: [...volei.dias] }, { dias: ['SEG', 'QUA'], horaInicio: '18:00', horaFim: '19:00' })).toBe(true)
    expect(horariosConflitam({ ...volei, dias: [...volei.dias] }, { dias: ['QUA'], horaInicio: '16:00', horaFim: '17:30' })).toBe(true)
  })

  it('não conflita em dias diferentes', () => {
    expect(horariosConflitam({ ...volei, dias: [...volei.dias] }, { dias: ['TER', 'QUI'], horaInicio: '17:00', horaFim: '19:00' })).toBe(false)
  })

  it('não conflita quando uma termina exatamente quando a outra começa', () => {
    expect(horariosConflitam({ ...volei, dias: [...volei.dias] }, { dias: ['SEG'], horaInicio: '19:00', horaFim: '20:00' })).toBe(false)
  })

  it('descreve os dias no formato do protótipo', () => {
    expect(descreverDias(['QUI', 'TER'])).toBe('Terça e quinta')
    expect(descreverDias(['SAB'])).toBe('Sábado')
    expect(descreverDias(['SEG', 'QUA', 'SEX'])).toBe('Segunda, quarta e sexta')
  })
})
