import jwt from 'jsonwebtoken'
import { beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, criarUsuario, limparBanco, novoCpf, SENHA, ultimoCodigo, usuarioLogado } from './helpers.js'

const cookieRefresh = (resposta: { headers: Record<string, unknown> }) =>
  ([] as string[]).concat((resposta.headers['set-cookie'] as string[] | undefined) ?? []).find((c) => c.startsWith('ife_refresh='))

function dadosCadastro(sobrescrever: Record<string, unknown> = {}) {
  const sufixo = Math.random().toString(36).slice(2, 8)
  return {
    nome: 'Joana Ribeiro',
    cpf: novoCpf(),
    matricula: `20261${Math.floor(Math.random() * 1e6)}`,
    email: `joana.${sufixo}@aluno.ifal.edu.br`,
    senha: SENHA,
    aceiteLgpd: true,
    ...sobrescrever,
  }
}

beforeEach(limparBanco)

describe('POST /api/auth/cadastro (RF-01.1)', () => {
  it('cria a conta como ALUNO, guarda a senha com Argon2id e envia o OTP', async () => {
    const dados = dadosCadastro()
    const resposta = await api().post('/api/auth/cadastro').send(dados).expect(201)

    expect(resposta.body.usuario).toMatchObject({ email: dados.email, papel: 'ALUNO' })
    expect(resposta.body.usuario).not.toHaveProperty('senhaHash')

    const salvo = await prisma.usuario.findUniqueOrThrow({ where: { email: dados.email } })
    expect(salvo.senhaHash).toMatch(/^\$argon2id\$/)
    expect(salvo.senhaHash).not.toContain(SENHA)
    expect(salvo.emailVerificadoEm).toBeNull()
    expect(ultimoCodigo(dados.email)).toMatch(/^\d{6}$/)
  })

  it('ignora tentativa de se cadastrar com papel elevado (mass assignment)', async () => {
    const dados = dadosCadastro({ papel: 'ADMIN' })
    const resposta = await api().post('/api/auth/cadastro').send(dados).expect(201)
    expect(resposta.body.usuario.papel).toBe('ALUNO')
  })

  it('devolve erros por campo para dados inválidos', async () => {
    const resposta = await api()
      .post('/api/auth/cadastro')
      .send(dadosCadastro({ cpf: '111.111.111-11', email: 'joana@gmail.com', senha: 'fraca', aceiteLgpd: false }))
      .expect(400)

    expect(resposta.body.erro.codigo).toBe('DADOS_INVALIDOS')
    expect(Object.keys(resposta.body.erro.campos)).toEqual(expect.arrayContaining(['cpf', 'email', 'senha', 'aceiteLgpd']))
  })

  it('bloqueia CPF, e-mail e matrícula repetidos (RN-04)', async () => {
    const dados = dadosCadastro()
    await api().post('/api/auth/cadastro').send(dados).expect(201)
    const resposta = await api().post('/api/auth/cadastro').send(dados).expect(409)
    expect(Object.keys(resposta.body.erro.campos).sort()).toEqual(['cpf', 'email', 'matricula'])
  })
})

describe('verificação por OTP (RF-01.2)', () => {
  it('não deixa entrar antes de verificar; com o código certo, abre a sessão', async () => {
    const dados = dadosCadastro()
    await api().post('/api/auth/cadastro').send(dados).expect(201)

    const antes = await api().post('/api/auth/login').send({ email: dados.email, senha: dados.senha }).expect(403)
    expect(antes.body.erro.codigo).toBe('EMAIL_NAO_VERIFICADO')

    const verificado = await api()
      .post('/api/auth/verificar-email')
      .send({ email: dados.email, codigo: ultimoCodigo(dados.email) })
      .expect(200)
    expect(verificado.body.accessToken).toBeTruthy()
    expect(cookieRefresh(verificado)).toContain('HttpOnly')

    await api().post('/api/auth/login').send({ email: dados.email, senha: dados.senha }).expect(200)
  })

  it('bloqueia o código após 5 tentativas erradas', async () => {
    const dados = dadosCadastro()
    await api().post('/api/auth/cadastro').send(dados).expect(201)
    const correto = ultimoCodigo(dados.email)!
    const errado = correto === '000000' ? '111111' : '000000'

    for (let i = 0; i < 5; i++) {
      await api().post('/api/auth/verificar-email').send({ email: dados.email, codigo: errado }).expect(400)
    }
    const resposta = await api().post('/api/auth/verificar-email').send({ email: dados.email, codigo: correto }).expect(400)
    expect(resposta.body.erro.codigo).toBe('CODIGO_EXPIRADO')
  })

  it('guarda só o hash do código, nunca o código em texto', async () => {
    const dados = dadosCadastro()
    await api().post('/api/auth/cadastro').send(dados).expect(201)
    const registro = await prisma.codigoVerificacao.findFirstOrThrow()
    expect(registro.codigoHash).toHaveLength(64)
    expect(registro.codigoHash).not.toBe(ultimoCodigo(dados.email))
  })

  it('exige intervalo de 60 s entre reenvios', async () => {
    const dados = dadosCadastro()
    await api().post('/api/auth/cadastro').send(dados).expect(201)
    const resposta = await api().post('/api/auth/reenviar-codigo').send({ email: dados.email }).expect(429)
    expect(resposta.body.erro.codigo).toBe('AGUARDE_REENVIO')
  })
})

describe('login, sessão e logout (RF-01.3)', () => {
  it('recusa senha errada e e-mail inexistente com a mesma mensagem', async () => {
    const usuario = await criarUsuario()
    const senhaErrada = await api().post('/api/auth/login').send({ email: usuario.email, senha: 'Outra@senha1' }).expect(401)
    const inexistente = await api().post('/api/auth/login').send({ email: 'ninguem@aluno.ifal.edu.br', senha: SENHA }).expect(401)
    expect(senhaErrada.body).toEqual(inexistente.body)
  })

  it('aplica rate limit após 5 tentativas de login', async () => {
    const usuario = await criarUsuario()
    for (let i = 0; i < 5; i++) {
      await api().post('/api/auth/login').send({ email: usuario.email, senha: 'Errada@123' }).expect(401)
    }
    const bloqueado = await api().post('/api/auth/login').send({ email: usuario.email, senha: SENHA }).expect(429)
    expect(bloqueado.body.erro.codigo).toBe('MUITAS_TENTATIVAS')
  })

  it('emite JWT HS256 com papel e validade curta; cookie httpOnly, SameSite=Strict, path /api/auth', async () => {
    const usuario = await criarUsuario('ATLETICA')
    const resposta = await api().post('/api/auth/login').send({ email: usuario.email, senha: SENHA }).expect(200)

    const decodificado = jwt.decode(resposta.body.accessToken, { complete: true })!
    expect(decodificado.header.alg).toBe('HS256')
    const payload = decodificado.payload as jwt.JwtPayload
    expect(payload).toMatchObject({ sub: usuario.id, papel: 'ATLETICA' })
    expect(payload.exp! - payload.iat!).toBe(15 * 60)

    const cookie = cookieRefresh(resposta)!
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/SameSite=Strict/)
    expect(cookie).toMatch(/Path=\/api\/auth/)
  })

  it('protege /eu: sem token, token adulterado ou com alg "none" → 401', async () => {
    const { token } = await usuarioLogado()
    await api().get('/api/auth/eu').expect(401)
    await api().get('/api/auth/eu').set(bearer(`${token}x`)).expect(401)

    const [, corpo] = token.split('.')
    const semAssinatura = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${corpo}.`
    await api().get('/api/auth/eu').set(bearer(semAssinatura)).expect(401)

    const ok = await api().get('/api/auth/eu').set(bearer(token)).expect(200)
    expect(ok.body.usuario).not.toHaveProperty('cpf')
  })

  it('renova com rotação do refresh token e derruba tudo se um token antigo for reutilizado', async () => {
    const usuario = await criarUsuario()
    const login = await api().post('/api/auth/login').send({ email: usuario.email, senha: SENHA }).expect(200)
    const cookieAntigo = cookieRefresh(login)!.split(';')[0]

    const renovado = await api().post('/api/auth/refresh').set('Cookie', cookieAntigo).expect(200)
    const cookieNovo = cookieRefresh(renovado)!.split(';')[0]
    expect(cookieNovo).not.toBe(cookieAntigo)

    // Simula o reuso fora da janela de tolerância (ex.: token roubado).
    await prisma.sessao.updateMany({
      where: { substituidaPorId: { not: null } },
      data: { revogadaEm: new Date(Date.now() - 60_000) },
    })
    await api().post('/api/auth/refresh').set('Cookie', cookieAntigo).expect(401)
    // Todas as sessões do usuário foram revogadas, inclusive a nova.
    await api().post('/api/auth/refresh').set('Cookie', cookieNovo).expect(401)

    const log = await prisma.logAuditoria.findFirst({ where: { acao: 'REFRESH_TOKEN_REUTILIZADO' } })
    expect(log).not.toBeNull()
  })

  it('logout revoga a sessão no servidor', async () => {
    const usuario = await criarUsuario()
    const login = await api().post('/api/auth/login').send({ email: usuario.email, senha: SENHA }).expect(200)
    const cookie = cookieRefresh(login)!.split(';')[0]

    await api().post('/api/auth/logout').set('Cookie', cookie).expect(204)
    await api().post('/api/auth/refresh').set('Cookie', cookie).expect(401)
  })
})

describe('recuperação de senha (RF-01.3)', () => {
  it('troca a senha com o código e encerra as sessões abertas', async () => {
    const usuario = await criarUsuario()
    const login = await api().post('/api/auth/login').send({ email: usuario.email, senha: SENHA }).expect(200)
    const cookie = cookieRefresh(login)!.split(';')[0]

    await api().post('/api/auth/esqueci-senha').send({ email: usuario.email }).expect(202)
    await api()
      .post('/api/auth/redefinir-senha')
      .send({ email: usuario.email, codigo: ultimoCodigo(usuario.email), novaSenha: 'Nova@senha2' })
      .expect(204)

    await api().post('/api/auth/refresh').set('Cookie', cookie).expect(401)
    await api().post('/api/auth/login').send({ email: usuario.email, senha: 'Nova@senha2' }).expect(200)
  })
})
