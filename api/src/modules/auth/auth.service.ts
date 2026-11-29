import { env } from '../../config/env.js'
import type { FinalidadeCodigo, Papel } from '../../generated/prisma/enums.js'
import { registrarLog } from '../../lib/auditoria.js'
import { enviarEmail } from '../../lib/email.js'
import { AppError } from '../../lib/erros.js'
import { prisma } from '../../lib/prisma.js'
import {
  conferirSenha,
  gerarCodigoOtp,
  gerarHashSenha,
  gerarTokenOpaco,
  hashesIguais,
  hashFicticioSenha,
  sha256,
} from '../../lib/seguranca.js'
import { assinarTokenAcesso } from '../../lib/tokens.js'
import { VERSAO_TERMO_LGPD, type CadastroInput } from './auth.schemas.js'

/** Regras do OTP (RF-01.2): 6 dígitos, válido por 10 min, 5 tentativas, reenvio após 60 s. */
export const OTP = { validadeMin: 10, maxTentativas: 5, intervaloReenvioSeg: 60 } as const

/** Contexto da requisição guardado na sessão e na auditoria. */
export type ContextoRequisicao = { ip?: string; userAgent?: string }

type UsuarioBase = { id: string; nome: string; email: string; matricula: string; papel: Papel }

/** Dados do usuário que podem sair da API (sem hash, CPF ou datas internas). */
export function usuarioPublico(usuario: UsuarioBase) {
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    matricula: usuario.matricula,
    papel: usuario.papel,
  }
}

// ── Cadastro (RF-01.1) ───────────────────────────────────────────────────

export async function cadastrar(dados: CadastroInput, ctx: ContextoRequisicao) {
  // RN-04: CPF, e-mail e matrícula únicos. Checamos antes para devolver o erro no campo certo.
  const existentes = await prisma.usuario.findMany({
    where: { OR: [{ cpf: dados.cpf }, { email: dados.email }, { matricula: dados.matricula }] },
    select: { cpf: true, email: true, matricula: true },
  })
  if (existentes.length) {
    const campos: Record<string, string[]> = {}
    if (existentes.some((u) => u.cpf === dados.cpf)) campos.cpf = ['CPF já cadastrado.']
    if (existentes.some((u) => u.email === dados.email)) campos.email = ['E-mail já cadastrado.']
    if (existentes.some((u) => u.matricula === dados.matricula)) campos.matricula = ['Matrícula já cadastrada.']
    throw new AppError(409, 'CADASTRO_DUPLICADO', 'Já existe uma conta com estes dados.', campos)
  }

  const usuario = await prisma.usuario.create({
    data: {
      nome: dados.nome,
      cpf: dados.cpf,
      matricula: dados.matricula,
      email: dados.email,
      curso: dados.curso || null,
      senhaHash: await gerarHashSenha(dados.senha),
      papel: 'ALUNO',
      consentimentoEm: new Date(),
      consentimentoVersao: VERSAO_TERMO_LGPD,
    },
  })

  await registrarLog({
    usuarioId: usuario.id,
    acao: 'USUARIO_CADASTRADO',
    entidade: 'Usuario',
    entidadeId: usuario.id,
    ip: ctx.ip,
  })
  await emitirCodigo(usuario, 'VERIFICACAO_EMAIL')

  return usuarioPublico(usuario)
}

// ── Código OTP (RF-01.2) ─────────────────────────────────────────────────

/**
 * Gera um novo OTP, invalida os anteriores da mesma finalidade e envia por
 * e-mail. No banco fica só o hash SHA-256 do código.
 */
async function emitirCodigo(usuario: { id: string; nome: string; email: string }, finalidade: FinalidadeCodigo) {
  const ultimo = await prisma.codigoVerificacao.findFirst({
    where: { usuarioId: usuario.id, finalidade },
    orderBy: { criadoEm: 'desc' },
  })
  const segundosDesdeUltimo = ultimo ? (Date.now() - ultimo.criadoEm.getTime()) / 1000 : Infinity
  if (segundosDesdeUltimo < OTP.intervaloReenvioSeg) {
    const aguardar = Math.ceil(OTP.intervaloReenvioSeg - segundosDesdeUltimo)
    throw new AppError(429, 'AGUARDE_REENVIO', `Aguarde ${aguardar} s para pedir um novo código.`)
  }

  const codigo = gerarCodigoOtp()
  await prisma.$transaction([
    prisma.codigoVerificacao.updateMany({
      where: { usuarioId: usuario.id, finalidade, usadoEm: null },
      data: { usadoEm: new Date() },
    }),
    prisma.codigoVerificacao.create({
      data: {
        usuarioId: usuario.id,
        finalidade,
        codigoHash: sha256(codigo),
        expiraEm: new Date(Date.now() + OTP.validadeMin * 60_000),
      },
    }),
  ])

  const verificacao = finalidade === 'VERIFICACAO_EMAIL'
  await enviarEmail({
    para: usuario.email,
    assunto: verificacao ? 'IF Esportes — confirme seu e-mail' : 'IF Esportes — recuperação de senha',
    texto: [
      `Olá, ${usuario.nome.split(' ')[0]}!`,
      '',
      verificacao ? 'Seu código para confirmar o e-mail é:' : 'Seu código para redefinir a senha é:',
      '',
      `    ${codigo}`,
      '',
      `O código expira em ${OTP.validadeMin} minutos. Se não foi você, ignore este e-mail.`,
    ].join('\n'),
  })
}

/** Confere o OTP. Errar incrementa tentativas; ao atingir o limite o código morre. */
async function consumirCodigo(usuarioId: string, finalidade: FinalidadeCodigo, codigo: string) {
  const registro = await prisma.codigoVerificacao.findFirst({
    where: { usuarioId, finalidade, usadoEm: null, expiraEm: { gt: new Date() } },
    orderBy: { criadoEm: 'desc' },
  })
  if (!registro || registro.tentativas >= OTP.maxTentativas) {
    throw new AppError(400, 'CODIGO_EXPIRADO', 'Código expirado ou bloqueado. Solicite um novo código.')
  }

  if (!hashesIguais(registro.codigoHash, sha256(codigo))) {
    const tentativas = registro.tentativas + 1
    await prisma.codigoVerificacao.update({ where: { id: registro.id }, data: { tentativas } })
    const restantes = OTP.maxTentativas - tentativas
    throw new AppError(
      400,
      'CODIGO_INVALIDO',
      restantes > 0 ? `Código incorreto. ${restantes} tentativa(s) restante(s).` : 'Código bloqueado. Solicite um novo.',
    )
  }

  await prisma.codigoVerificacao.update({ where: { id: registro.id }, data: { usadoEm: new Date() } })
}

export async function verificarEmail(email: string, codigo: string, ctx: ContextoRequisicao) {
  const usuario = await prisma.usuario.findUnique({ where: { email } })
  // Mesmo erro para e-mail inexistente: não revela quem tem conta.
  if (!usuario) throw new AppError(400, 'CODIGO_INVALIDO', 'Código incorreto.')
  if (usuario.emailVerificadoEm) throw new AppError(409, 'EMAIL_JA_VERIFICADO', 'E-mail já confirmado. Faça login.')

  await consumirCodigo(usuario.id, 'VERIFICACAO_EMAIL', codigo)
  const verificado = await prisma.usuario.update({
    where: { id: usuario.id },
    data: { emailVerificadoEm: new Date() },
  })
  await registrarLog({ usuarioId: usuario.id, acao: 'EMAIL_VERIFICADO', entidade: 'Usuario', entidadeId: usuario.id, ip: ctx.ip })

  // E-mail confirmado já abre a sessão (etapa 3 de 3: "Passaporte pronto").
  return criarSessao(verificado, ctx)
}

export async function reenviarCodigo(email: string) {
  const usuario = await prisma.usuario.findUnique({ where: { email } })
  // Resposta idêntica exista ou não a conta (evita enumeração de e-mails).
  if (!usuario || usuario.emailVerificadoEm) return
  await emitirCodigo(usuario, 'VERIFICACAO_EMAIL')
}

// ── Login, sessão e logout (RF-01.3) ─────────────────────────────────────

export async function login(email: string, senha: string, ctx: ContextoRequisicao) {
  const usuario = await prisma.usuario.findUnique({ where: { email } })

  // Sempre roda o Argon2 (com hash fictício se o e-mail não existe), para o
  // tempo de resposta não denunciar quais e-mails estão cadastrados.
  const senhaOk = await conferirSenha(usuario?.senhaHash ?? (await hashFicticioSenha()), senha)

  if (!usuario || !senhaOk) {
    await registrarLog({
      usuarioId: usuario?.id,
      acao: 'LOGIN_FALHOU',
      entidade: 'Usuario',
      entidadeId: usuario?.id,
      ip: ctx.ip,
    })
    throw new AppError(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.')
  }

  if (!usuario.emailVerificadoEm) {
    throw new AppError(403, 'EMAIL_NAO_VERIFICADO', 'Confirme seu e-mail com o código enviado antes de entrar.')
  }

  await registrarLog({ usuarioId: usuario.id, acao: 'LOGIN', entidade: 'Usuario', entidadeId: usuario.id, ip: ctx.ip })
  return criarSessao(usuario, ctx)
}

/**
 * Abre uma sessão: refresh token opaco (vai para cookie httpOnly; no banco
 * só o hash) + JWT de acesso de curta duração (vai no corpo da resposta).
 */
async function criarSessao(usuario: UsuarioBase, ctx: ContextoRequisicao) {
  const refreshToken = gerarTokenOpaco()
  const sessao = await prisma.sessao.create({
    data: {
      usuarioId: usuario.id,
      tokenHash: sha256(refreshToken),
      expiraEm: new Date(Date.now() + env.REFRESH_TOKEN_DIAS * 86_400_000),
      ip: ctx.ip,
      userAgent: ctx.userAgent?.slice(0, 255),
    },
  })
  return {
    sessaoId: sessao.id,
    refreshToken,
    refreshExpiraEm: sessao.expiraEm,
    accessToken: assinarTokenAcesso(usuario),
    usuario: usuarioPublico(usuario),
  }
}

/** Janela em que um refresh token recém-rotacionado ainda pode chegar (duas abas, rede lenta). */
const TOLERANCIA_ROTACAO_MS = 30_000

/**
 * Renova a sessão com rotação do refresh token. Se um token já rotacionado
 * for reapresentado fora da janela de tolerância, assumimos roubo e
 * revogamos todas as sessões do usuário.
 */
export async function renovarSessao(refreshToken: string | undefined, ctx: ContextoRequisicao) {
  if (!refreshToken) throw new AppError(401, 'SESSAO_INVALIDA', 'Sessão encerrada. Faça login novamente.')

  const sessao = await prisma.sessao.findUnique({
    where: { tokenHash: sha256(refreshToken) },
    include: { usuario: true },
  })
  if (!sessao || sessao.expiraEm < new Date()) {
    throw new AppError(401, 'SESSAO_INVALIDA', 'Sessão encerrada. Faça login novamente.')
  }

  if (sessao.revogadaEm) {
    const reutilizado =
      sessao.substituidaPorId && Date.now() - sessao.revogadaEm.getTime() > TOLERANCIA_ROTACAO_MS
    if (reutilizado) {
      await prisma.sessao.updateMany({
        where: { usuarioId: sessao.usuarioId, revogadaEm: null },
        data: { revogadaEm: new Date() },
      })
      await registrarLog({
        usuarioId: sessao.usuarioId,
        acao: 'REFRESH_TOKEN_REUTILIZADO',
        entidade: 'Sessao',
        entidadeId: sessao.id,
        ip: ctx.ip,
      })
    }
    throw new AppError(401, 'SESSAO_INVALIDA', 'Sessão encerrada. Faça login novamente.')
  }

  const nova = await criarSessao(sessao.usuario, ctx)
  // `revogadaEm: null` no filtro torna a rotação atômica: só uma requisição concorrente vence.
  const { count } = await prisma.sessao.updateMany({
    where: { id: sessao.id, revogadaEm: null },
    data: { revogadaEm: new Date(), substituidaPorId: nova.sessaoId },
  })
  if (count === 0) {
    await prisma.sessao.update({ where: { id: nova.sessaoId }, data: { revogadaEm: new Date() } })
    throw new AppError(401, 'SESSAO_INVALIDA', 'Sessão encerrada. Faça login novamente.')
  }
  return nova
}

export async function logout(refreshToken: string | undefined, ctx: ContextoRequisicao) {
  if (!refreshToken) return
  const sessao = await prisma.sessao.findUnique({ where: { tokenHash: sha256(refreshToken) } })
  if (!sessao || sessao.revogadaEm) return
  await prisma.sessao.update({ where: { id: sessao.id }, data: { revogadaEm: new Date() } })
  await registrarLog({ usuarioId: sessao.usuarioId, acao: 'LOGOUT', entidade: 'Sessao', entidadeId: sessao.id, ip: ctx.ip })
}

export async function usuarioAtual(id: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id } })
  if (!usuario) throw new AppError(401, 'SESSAO_INVALIDA', 'Sessão encerrada. Faça login novamente.')
  return usuarioPublico(usuario)
}

// ── Recuperação de senha (RF-01.3) ───────────────────────────────────────

export async function solicitarRecuperacao(email: string) {
  const usuario = await prisma.usuario.findUnique({ where: { email } })
  if (!usuario?.emailVerificadoEm) return
  try {
    await emitirCodigo(usuario, 'RECUPERACAO_SENHA')
  } catch (erro) {
    // O intervalo de reenvio não é exposto aqui: a resposta é sempre a mesma.
    if (!(erro instanceof AppError && erro.codigo === 'AGUARDE_REENVIO')) throw erro
  }
}

export async function redefinirSenha(email: string, codigo: string, novaSenha: string, ctx: ContextoRequisicao) {
  const usuario = await prisma.usuario.findUnique({ where: { email } })
  if (!usuario) throw new AppError(400, 'CODIGO_INVALIDO', 'Código incorreto.')

  await consumirCodigo(usuario.id, 'RECUPERACAO_SENHA', codigo)
  await prisma.$transaction([
    prisma.usuario.update({ where: { id: usuario.id }, data: { senhaHash: await gerarHashSenha(novaSenha) } }),
    // Trocar a senha derruba todas as sessões abertas (ex.: em um aparelho perdido).
    prisma.sessao.updateMany({ where: { usuarioId: usuario.id, revogadaEm: null }, data: { revogadaEm: new Date() } }),
  ])
  await registrarLog({ usuarioId: usuario.id, acao: 'SENHA_REDEFINIDA', entidade: 'Usuario', entidadeId: usuario.id, ip: ctx.ip })
}
