import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

export type Email = { para: string; assunto: string; texto: string }

/**
 * Em testes os e-mails ficam nesta caixa em memória (os testes leem o OTP
 * daqui). Em dev, com SMTP_HOST configurado, vão para o Mailpit
 * (http://localhost:8025); sem SMTP_HOST, o conteúdo é impresso no console.
 */
export const caixaDeSaidaTeste: Email[] = []

const transporte = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null

export async function enviarEmail(email: Email) {
  if (env.NODE_ENV === 'test') {
    caixaDeSaidaTeste.push(email)
    return
  }

  if (!transporte) {
    console.info(`[e-mail] para=${email.para} assunto="${email.assunto}"\n${email.texto}`)
    return
  }

  try {
    await transporte.sendMail({ from: env.SMTP_FROM, to: email.para, subject: email.assunto, text: email.texto })
  } catch (erro) {
    // Falha de SMTP não pode derrubar o cadastro: o usuário pode pedir reenvio.
    console.error('[e-mail] falha ao enviar:', erro)
  }
}
