/** Validações de domínio reaproveitadas pelos schemas Zod e pelo seed. */

export const DOMINIOS_INSTITUCIONAIS = ['@aluno.ifal.edu.br', '@ifal.edu.br'] as const

export function apenasDigitos(valor: string) {
  return valor.replace(/\D/g, '')
}

/** Valida CPF pelos dígitos verificadores (módulo 11). Aceita com ou sem máscara. */
export function cpfValido(valor: string) {
  const cpf = apenasDigitos(valor)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false

  const digito = (base: string) => {
    const soma = [...base].reduce((total, d, i) => total + Number(d) * (base.length + 1 - i), 0)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }

  return digito(cpf.slice(0, 9)) === Number(cpf[9]) && digito(cpf.slice(0, 10)) === Number(cpf[10])
}

export function emailInstitucional(email: string) {
  const normalizado = email.trim().toLowerCase()
  return DOMINIOS_INSTITUCIONAIS.some((dominio) => normalizado.endsWith(dominio))
}

/** "HH:MM" → minutos desde 00:00. */
export function minutos(hora: string) {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}
