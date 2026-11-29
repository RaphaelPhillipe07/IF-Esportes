import { beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, criarTurma, limparBanco, usuarioLogado } from './helpers.js'

const solicitar = (token: string, turmaId: string) =>
  api().post('/api/inscricoes').set(bearer(token)).send({ turmaId, aceiteRegulamento: true })

beforeEach(limparBanco)

describe('POST /api/inscricoes — solicitar vaga (RF-03)', () => {
  it('com vaga: registra como PENDENTE e devolve o protocolo', async () => {
    const turma = await criarTurma({ capacidade: 2 })
    const { token } = await usuarioLogado()

    const resposta = await solicitar(token, turma.id).expect(201)
    expect(resposta.body.inscricao).toMatchObject({ status: 'PENDENTE', posicaoFila: null })
    expect(resposta.body.inscricao.protocolo).toMatch(/^2026\.2-MOD-\d{4}$/)
    expect(resposta.body.inscricao.turma).toMatchObject({ ocupadas: 1, vagasRestantes: 1 })
  })

  it('exige login (401), papel ALUNO (403) e aceite do regulamento (400)', async () => {
    const turma = await criarTurma({})
    await api().post('/api/inscricoes').send({ turmaId: turma.id, aceiteRegulamento: true }).expect(401)

    const atletica = await usuarioLogado('ATLETICA')
    await solicitar(atletica.token, turma.id).expect(403)

    const aluno = await usuarioLogado()
    await api().post('/api/inscricoes').set(bearer(aluno.token)).send({ turmaId: turma.id, aceiteRegulamento: false }).expect(400)
  })

  it('RN-01: turma lotada coloca o aluno na fila com a posição', async () => {
    const turma = await criarTurma({ capacidade: 1 })
    const primeiro = await usuarioLogado()
    const segundo = await usuarioLogado()
    const terceiro = await usuarioLogado()

    await solicitar(primeiro.token, turma.id).expect(201)
    const fila1 = await solicitar(segundo.token, turma.id).expect(201)
    const fila2 = await solicitar(terceiro.token, turma.id).expect(201)

    expect(fila1.body.inscricao).toMatchObject({ status: 'FILA', posicaoFila: 1 })
    expect(fila2.body.inscricao).toMatchObject({ status: 'FILA', posicaoFila: 2 })
  })

  it('RN-02: bloqueia conflito de dia e horário explicando a outra modalidade', async () => {
    const volei = await criarTurma({ dias: ['SEG', 'QUA'], horaInicio: '17:00', horaFim: '19:00' })
    const natacao = await criarTurma({ dias: ['SEG', 'QUA'], horaInicio: '18:00', horaFim: '19:00' })
    const { token } = await usuarioLogado()

    await solicitar(token, volei.id).expect(201)
    const resposta = await solicitar(token, natacao.id).expect(409)
    expect(resposta.body.erro.codigo).toBe('CONFLITO_DE_HORARIO')
    expect(resposta.body.erro.mensagem).toContain('Segunda e quarta, 17h00 – 19h00')
  })

  it('não permite duas inscrições na mesma modalidade', async () => {
    const turmaA = await criarTurma({ modalidadeSlug: 'natacao-teste', dias: ['TER'] })
    const turmaB = await criarTurma({ modalidadeSlug: 'natacao-teste', dias: ['SAB'] })
    const { token } = await usuarioLogado()

    await solicitar(token, turmaA.id).expect(201)
    const resposta = await solicitar(token, turmaB.id).expect(409)
    expect(resposta.body.erro.codigo).toBe('JA_INSCRITO')
  })

  it('concorrência: dois alunos disputando a última vaga não estouram a capacidade', async () => {
    const turma = await criarTurma({ capacidade: 1 })
    const alunos = await Promise.all([usuarioLogado(), usuarioLogado(), usuarioLogado(), usuarioLogado()])

    const respostas = await Promise.all(alunos.map(({ token }) => solicitar(token, turma.id)))
    const status = respostas.map((resposta) => resposta.body.inscricao.status).sort()

    expect(status).toEqual(['FILA', 'FILA', 'FILA', 'PENDENTE'])
    expect(await prisma.inscricao.count({ where: { turmaId: turma.id, status: 'PENDENTE' } })).toBe(1)
  })
})

describe('cancelamento, promoção da fila e homologação', () => {
  it('cancelar libera a vaga e promove o primeiro da fila com prazo de 24h', async () => {
    const turma = await criarTurma({ capacidade: 1 })
    const dono = await usuarioLogado()
    const espera = await usuarioLogado()

    const vaga = await solicitar(dono.token, turma.id).expect(201)
    const fila = await solicitar(espera.token, turma.id).expect(201)

    await api()
      .post(`/api/inscricoes/${vaga.body.inscricao.id}/cancelar`)
      .set(bearer(dono.token))
      .send({ motivo: 'Mudança de horário de estágio' })
      .expect(200)

    const promovida = await prisma.inscricao.findUniqueOrThrow({ where: { id: fila.body.inscricao.id } })
    expect(promovida.status).toBe('PENDENTE')
    const horas = (promovida.prazoConfirmacao!.getTime() - Date.now()) / 3_600_000
    expect(horas).toBeGreaterThan(23.9)

    // O promovido confirma; depois a atlética homologa.
    await api().post(`/api/inscricoes/${promovida.id}/confirmar`).set(bearer(espera.token)).expect(200)
    const atletica = await usuarioLogado('ATLETICA')
    const homologada = await api().post(`/api/inscricoes/${promovida.id}/homologar`).set(bearer(atletica.token)).expect(200)
    expect(homologada.body.inscricao.status).toBe('ATIVA')
  })

  it('promoção não confirmada no prazo expira e passa a vaga ao próximo', async () => {
    const turma = await criarTurma({ capacidade: 1 })
    const [dono, segundo, terceiro, novo] = await Promise.all([usuarioLogado(), usuarioLogado(), usuarioLogado(), usuarioLogado()])

    const vaga = await solicitar(dono.token, turma.id).expect(201)
    const fila1 = await solicitar(segundo.token, turma.id).expect(201)
    const fila2 = await solicitar(terceiro.token, turma.id).expect(201)
    await api().post(`/api/inscricoes/${vaga.body.inscricao.id}/cancelar`).set(bearer(dono.token)).send({}).expect(200)

    // O prazo do promovido vence…
    await prisma.inscricao.update({ where: { id: fila1.body.inscricao.id }, data: { prazoConfirmacao: new Date(Date.now() - 1000) } })
    // …e a próxima operação na turma processa a expiração.
    await solicitar(novo.token, turma.id).expect(201)

    expect((await prisma.inscricao.findUniqueOrThrow({ where: { id: fila1.body.inscricao.id } })).status).toBe('CANCELADA')
    expect((await prisma.inscricao.findUniqueOrThrow({ where: { id: fila2.body.inscricao.id } })).status).toBe('PENDENTE')
  })

  it('aluno não cancela inscrição de outro aluno nem homologa', async () => {
    const turma = await criarTurma({})
    const dono = await usuarioLogado()
    const intruso = await usuarioLogado()
    const inscricao = await solicitar(dono.token, turma.id).expect(201)

    await api().post(`/api/inscricoes/${inscricao.body.inscricao.id}/cancelar`).set(bearer(intruso.token)).send({}).expect(403)
    await api().post(`/api/inscricoes/${inscricao.body.inscricao.id}/homologar`).set(bearer(intruso.token)).expect(403)
  })

  it('GET /minhas lista só as inscrições do próprio aluno', async () => {
    const turma = await criarTurma({ capacidade: 5 })
    const marina = await usuarioLogado()
    const outro = await usuarioLogado()
    await solicitar(marina.token, turma.id).expect(201)
    await solicitar(outro.token, turma.id).expect(201)

    const resposta = await api().get('/api/inscricoes/minhas').set(bearer(marina.token)).expect(200)
    expect(resposta.body.inscricoes).toHaveLength(1)
  })
})
