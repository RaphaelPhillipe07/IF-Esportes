import { z } from 'zod'
import { apenasDigitos, cpfValido, emailInstitucional } from '../../lib/validadores.js'

/** Versão vigente do termo de uso/LGPD aceito no cadastro (RF-01.5). */
export const VERSAO_TERMO_LGPD = '2026.1'

const email = z
  .string({ error: 'Informe o e-mail.' })
  .trim()
  .toLowerCase()
  .pipe(z.email('E-mail inválido.').max(160))

const emailCadastro = email.refine(emailInstitucional, {
  message: 'Use o e-mail institucional (@aluno.ifal.edu.br ou @ifal.edu.br).',
})

/** Política de senha (RNF-03): 8–128 caracteres com letra, número e caractere especial. */
const senhaForte = z
  .string({ error: 'Informe a senha.' })
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .max(128, 'A senha pode ter no máximo 128 caracteres.')
  .regex(/[A-Za-z]/, 'Inclua pelo menos uma letra.')
  .regex(/\d/, 'Inclua pelo menos um número.')
  .regex(/[^A-Za-z0-9]/, 'Inclua pelo menos um caractere especial.')

const codigo = z.string({ error: 'Informe o código.' }).regex(/^\d{6}$/, 'O código tem 6 dígitos.')

export const cadastroSchema = z.object({
  nome: z
    .string({ error: 'Informe o nome completo.' })
    .trim()
    .min(3, 'Informe o nome completo.')
    .max(120)
    .refine((nome) => nome.split(/\s+/).length >= 2, 'Informe nome e sobrenome.'),
  cpf: z
    .string({ error: 'Informe o CPF.' })
    .refine(cpfValido, 'CPF inválido.')
    .transform(apenasDigitos),
  matricula: z
    .string({ error: 'Informe a matrícula ou SIAPE.' })
    .transform(apenasDigitos)
    .pipe(z.string().min(5, 'Matrícula/SIAPE inválida.').max(20, 'Matrícula/SIAPE inválida.')),
  email: emailCadastro,
  curso: z.string().trim().max(120).optional(),
  senha: senhaForte,
  // `literal(true)`: sem aceite explícito o cadastro é rejeitado.
  aceiteLgpd: z.literal(true, { error: 'É preciso aceitar o termo de uso e a política de privacidade.' }),
})
// Observação: não existe campo "papel" aqui. Todo autocadastro nasce ALUNO;
// campos extras enviados pelo cliente são descartados pelo Zod (mass assignment).

export const loginSchema = z.object({
  email,
  senha: z.string({ error: 'Informe a senha.' }).min(1, 'Informe a senha.').max(128),
})

export const verificarEmailSchema = z.object({ email, codigo })

export const reenviarCodigoSchema = z.object({ email })

export const esqueciSenhaSchema = z.object({ email })

export const redefinirSenhaSchema = z.object({ email, codigo, novaSenha: senhaForte })

export type CadastroInput = z.infer<typeof cadastroSchema>
