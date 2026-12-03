import request from 'supertest'
import { criarApp } from '../src/app.js'
import type { DiaSemana, Papel } from '../src/generated/prisma/enums.js'
import { caixaDeSaidaTeste } from '../src/lib/email.js'
import { prisma } from '../src/lib/prisma.js'
import { gerarHashSenha } from '../src/lib/seguranca.js'

export const app = criarApp()
export const api = () => request(app)
export const SENHA = 'Senha@forte1'

let sequencia = 0
let hashSenha: Promise<string> | undefined

export async function limparBanco() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE logs_auditoria, encomendas, produtos, materiais, reservas, espacos, noticia_anexos, noticias, participacoes_individuais, partidas, torneio_equipes, torneios, equipe_atletas, equipes, presencas, encontros, inscricoes, turmas, modalidades, sessoes, codigos_verificacao, usuarios, atleticas RESTART IDENTITY CASCADE',
  )
  caixaDeSaidaTeste.length = 0
}

/** CPF válido distinto a cada chamada. */
export function novoCpf() {
  sequencia++
  const base = String(200_000_000 + sequencia * 7_919 + Math.floor(Math.random() * 1000)).slice(-9)
  const digito = (parcial: string) => {
    const soma = [...parcial].reduce((total, d, i) => total + Number(d) * (parcial.length + 1 - i), 0)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  const d1 = digito(base)
  return `${base}${d1}${digito(base + d1)}`
}

/** Cria um usuário já verificado direto no banco. */
export async function criarUsuario(papel: Papel = 'ALUNO') {
  sequencia++
  hashSenha ??= gerarHashSenha(SENHA)
  return prisma.usuario.create({
    data: {
      nome: `Usuário Teste ${sequencia}`,
      email: `teste${sequencia}.${Date.now()}@aluno.ifal.edu.br`,
      matricula: `${Date.now()}`.slice(-8) + String(sequencia).padStart(4, '0'),
      cpf: novoCpf(),
      papel,
      senhaHash: await hashSenha,
      emailVerificadoEm: new Date(),
      consentimentoEm: new Date(),
      consentimentoVersao: 'teste',
    },
  })
}

/** Cria um usuário e devolve também o token de acesso obtido pelo login real. */
export async function usuarioLogado(papel: Papel = 'ALUNO') {
  const usuario = await criarUsuario(papel)
  const resposta = await api().post('/api/auth/login').send({ email: usuario.email, senha: SENHA }).expect(200)
  return { usuario, token: resposta.body.accessToken as string }
}

export async function criarTurma(opcoes: {
  capacidade?: number
  dias?: DiaSemana[]
  horaInicio?: string
  horaFim?: string
  local?: string
  modalidadeSlug?: string
}) {
  sequencia++
  const slug = opcoes.modalidadeSlug ?? `modalidade-${sequencia}`
  const modalidade = await prisma.modalidade.upsert({
    where: { slug },
    update: {},
    create: { slug, nome: `Modalidade ${sequencia}`, categoria: 'COLETIVA', descricao: 'Teste', local: 'Quadra', instrutor: 'Prof. Teste' },
  })
  return prisma.turma.create({
    data: {
      codigo: `t-${sequencia}`,
      nome: `Turma ${sequencia}`,
      semestre: '2026.2',
      local: opcoes.local ?? `Local ${sequencia}`,
      dias: opcoes.dias ?? ['SEG'],
      horaInicio: opcoes.horaInicio ?? '08:00',
      horaFim: opcoes.horaFim ?? '09:00',
      capacidade: opcoes.capacidade ?? 10,
      modalidadeId: modalidade.id,
    },
  })
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

/** Último código OTP enviado para o e-mail (lido da caixa de saída de teste). */
export function ultimoCodigo(email: string) {
  const mensagem = [...caixaDeSaidaTeste].reverse().find((item) => item.para === email)
  return mensagem?.texto.match(/\b(\d{6})\b/)?.[1]
}
