/**
 * CSV compatível com o Excel em português (RF-08.1): separador ";", quebra
 * de linha CRLF e BOM UTF-8 (acentos aparecem certos ao abrir o arquivo).
 *
 * Proteção contra "CSV injection" (OWASP): célula que começa com = + - @
 * (ou tab/CR) poderia virar fórmula no Excel; prefixamos com apóstrofo.
 */
export function gerarCsv(cabecalho: string[], linhas: (string | number | null | undefined)[][]) {
  const celula = (valor: string | number | null | undefined) => {
    let texto = valor === null || valor === undefined ? '' : String(valor)
    if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`
    return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
  }
  const conteudo = [cabecalho, ...linhas].map((linha) => linha.map(celula).join(';')).join('\r\n')
  return `﻿${conteudo}\r\n`
}
