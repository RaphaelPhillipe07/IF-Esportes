/**
 * Anonimização para exportações compartilhadas fora da coordenação (R-02 / LGPD).
 *
 * A regra é deliberadamente conservadora: preserva o mínimo para conferência
 * (primeiro nome, iniciais, prefixo/sufixo da matrícula) e remove o restante.
 * Não use estas funções para mascarar CPF em respostas internas — o CPF não
 * deve sair em relatórios.
 */

/** "Marina Cavalcante" → "Marina C."; nome de uma palavra permanece como está. */
export function mascararNome(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length <= 1) return partes[0] ?? ''
  const [primeiro, ...sobrenomes] = partes
  return `${primeiro} ${sobrenomes.map((parte) => `${parte[0].toUpperCase()}.`).join(' ')}`
}

/** "2023110405" → "202***05"; matrícula curta vira só asteriscos. */
export function mascararMatricula(matricula: string) {
  const valor = matricula.replace(/\s+/g, '')
  if (valor.length <= 5) return '*'.repeat(valor.length)
  return `${valor.slice(0, 3)}***${valor.slice(-2)}`
}

/** Linha de relatório com `aluno`/`matricula` (inscritos e fila). */
export function anonimizarPessoa<T extends { aluno: string; matricula: string }>(linha: T): T {
  return { ...linha, aluno: mascararNome(linha.aluno), matricula: mascararMatricula(linha.matricula) }
}
