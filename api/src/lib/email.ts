import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

export type Email = { para: string; assunto: string; texto: string }

/**
 * Em testes os e-mails ficam nesta caixa em memória (os testes leem o OTP
 * daqui). Em dev, com SMTP_HOST configurado, vão para o Mailpit
 * (http://localhost:8025); sem SMTP_HOST, o conteúdo é impresso no console.
 * Em produção no Render (portas SMTP bloqueadas no plano gratuito), defina
 * BREVO_API_KEY para enviar pela API HTTP do Brevo.
 */
export const caixaDeSaidaTeste: Email[] = []

const transporte = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      // Sem isso, uma porta bloqueada segura a requisição por até 2 minutos.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
  : null

/** "Nome <email@dominio>" → { name, email } (formato do SMTP_FROM). */
function remetente(from: string) {
  const casamento = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
  return casamento ? { name: casamento[1].trim() || undefined, email: casamento[2].trim() } : { email: from.trim() }
}

/**
 * Envio pela API HTTP do Brevo (porta 443). Usado quando BREVO_API_KEY está
 * definida — necessário no plano gratuito do Render, que bloqueia as portas SMTP.
 */
async function enviarPeloBrevo(email: Email) {
  const resposta = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: remetente(env.SMTP_FROM),
      to: [{ email: email.para }],
      subject: email.assunto,
      textContent: email.texto,
    }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!resposta.ok) throw new Error(`Brevo respondeu ${resposta.status}: ${await resposta.text()}`)
}

export async function enviarEmail(email: Email) {
  if (env.NODE_ENV === 'test') {
    caixaDeSaidaTeste.push(email)
    return
  }

  if (!env.BREVO_API_KEY && !transporte) {
    console.info(`[e-mail] para=${email.para} assunto="${email.assunto}"\n${email.texto}`)
    return
  }

  try {
    if (env.BREVO_API_KEY) await enviarPeloBrevo(email)
    else await transporte!.sendMail({ from: env.SMTP_FROM, to: email.para, subject: email.assunto, text: email.texto })
  } catch (erro) {
    // Falha de SMTP não pode derrubar o cadastro: o usuário pode pedir reenvio.
    console.error('[e-mail] falha ao enviar:', erro)
  }
}
