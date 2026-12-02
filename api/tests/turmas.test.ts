import { beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, criarTurma, limparBanco, usuarioLogado } from './helpers.js'

beforeEach(limparBanco)

const novaTurma = {
  nome: 'Turma D',
  local: 'Piscina do Campus',
  dias: ['SEX'],
  horaInicio: '07:00',
  horaFim: '08:00',
  capacidade: 12,
}

async function modalidade(slug = 'natacao') {
  return prisma.modalidade.create({
    data: { slug, nome: 'Natação', categoria: 'AQUATICA', descricao: 'Teste', local: 'Piscina do Campus', instrutor: 'Profa. Teste' },
  })
}

describe('cadastro de turma (somente ADMIN)', () => {
  it('ADMIN cadastra; a turma aparece no catálogo público e a ação vai para a auditoria', async () => {
    await modalidade()
    const admin = await usuarioLogado('ADMIN')

    const resposta = await api().post('/api/modalidades/natacao/turmas').set(bearer(admin.token)).send(novaTurma).expect(201)
    expect(resposta.body.turma).toMatchObject({ codigo: 'nat-d', diasTexto: 'Sexta', vagasRestantes: 12, situacao: 'aberta' })

    const catalogo = await api().get('/api/modalidades/natacao').expect(200)
    expect(catalogo.body.modalidade.turmas.map((t: { codigo: string }) => t.codigo)).toContain('nat-d')
    expect(await prisma.logAuditoria.count({ where: { acao: 'TURMA_CRIADA', usuarioId: admin.usuario.id } })).toBe(1)
  })

  it('ALUNO e ATLETICA recebem 403 no cadastro e na edição', async () => {
    await modalidade()
    const turma = await criarTurma({})
    for (const papel of ['ALUNO', 'ATLETICA'] as const) {
      const { token } = await usuarioLogado(papel)
      await api().post('/api/modalidades/natacao/turmas').set(bearer(token)).send(novaTurma).expect(403)
      await api().patch(`/api/turmas/${turma.id}`).set(bearer(token)).send({ capacidade: 10 }).expect(403)
    }
  })

  it('valida campos: horário invertido, capacidade e dias', async () => {
    await modalidade()
    const admin = await usuarioLogado('ADMIN')
    const resposta = await api()
      .post('/api/modalidades/natacao/turmas')
      .set(bearer(admin.token))
      .send({ ...novaTurma, horaInicio: '09:00', horaFim: '08:00', capacidade: 0, dias: [] })
      .expect(400)
    expect(Object.keys(resposta.body.erro.campos)).toEqual(expect.arrayContaining(['capacidade', 'dias']))
  })

  it('RF-02.4: bloqueia conflito de espaço no mesmo local, dia e horário', async () => {
    await modalidade()
    await criarTurma({ local: 'Piscina do Campus', dias: ['SEX'], horaInicio: '07:30', horaFim: '08:30' })
    const admin = await usuarioLogado('ADMIN')

    const resposta = await api().post('/api/modalidades/natacao/turmas').set(bearer(admin.token)).send(novaTurma).expect(409)
    expect(resposta.body.erro.codigo).toBe('CONFLITO_DE_ESPACO')
  })

  it('aumentar a capacidade promove automaticamente quem está na fila', async () => {
    const turma = await criarTurma({ capacidade: 1 })
    const [a, b] = await Promise.all([usuarioLogado(), usuarioLogado()])
    await api().post('/api/inscricoes').set(bearer(a.token)).send({ turmaId: turma.id, aceiteRegulamento: true }).expect(201)
    await api().post('/api/inscricoes').set(bearer(b.token)).send({ turmaId: turma.id, aceiteRegulamento: true }).expect(201)

    const admin = await usuarioLogado('ADMIN')
    const resposta = await api().patch(`/api/turmas/${turma.id}`).set(bearer(admin.token)).send({ capacidade: 2 }).expect(200)
    expect(resposta.body.turma).toMatchObject({ ocupadas: 2, fila: 0 })

    await api().patch(`/api/turmas/${turma.id}`).set(bearer(admin.token)).send({ capacidade: 1 }).expect(409)
  })

  it('edita nome, dias e horário sem mudar o código; a auditoria guarda antes e depois', async () => {
    const turma = await criarTurma({})
    const admin = await usuarioLogado('ADMIN')

    const resposta = await api()
      .patch(`/api/turmas/${turma.id}`)
      .set(bearer(admin.token))
      .send({ nome: 'Turma Noturna', dias: ['TER', 'QUI'], horaInicio: '19:00', horaFim: '20:30' })
      .expect(200)
    expect(resposta.body.turma).toMatchObject({
      codigo: turma.codigo,
      nome: 'Turma Noturna',
      diasTexto: 'Terça e quinta',
      horarioTexto: '19h00 – 20h30',
    })

    const log = await prisma.logAuditoria.findFirstOrThrow({ where: { acao: 'TURMA_ATUALIZADA', entidadeId: turma.id } })
    expect(log.detalhes).toMatchObject({ antes: { nome: turma.nome, horaInicio: '08:00' }, depois: { nome: 'Turma Noturna' } })
  })

  it('edição: término antes do início (com o valor atual) e conflito de espaço são recusados', async () => {
    const turma = await criarTurma({ local: 'Ginásio', dias: ['SEG'], horaInicio: '08:00', horaFim: '09:00' })
    await criarTurma({ local: 'Ginásio', dias: ['QUA'], horaInicio: '08:00', horaFim: '09:00' })
    const admin = await usuarioLogado('ADMIN')

    const invertido = await api().patch(`/api/turmas/${turma.id}`).set(bearer(admin.token)).send({ horaFim: '07:30' }).expect(400)
    expect(invertido.body.erro.campos).toHaveProperty('horaFim')

    const conflito = await api()
      .patch(`/api/turmas/${turma.id}`)
      .set(bearer(admin.token))
      .send({ dias: ['SEG', 'QUA'] })
      .expect(409)
    expect(conflito.body.erro.codigo).toBe('CONFLITO_DE_ESPACO')

    // Manter o próprio horário não conflita com a própria turma.
    await api().patch(`/api/turmas/${turma.id}`).set(bearer(admin.token)).send({ local: 'Ginásio', horaFim: '09:30' }).expect(200)
  })
})

describe('cadastro de modalidade e chave de inscrições (somente ADMIN)', () => {
  const novaModalidade = {
    nome: 'Tênis de Mesa',
    categoria: 'INDIVIDUAL',
    descricao: 'Treinos de tênis de mesa para todos os níveis.',
    local: 'Sala de Jogos',
    instrutor: 'Prof. Teste',
  }

  it('ADMIN cadastra modalidade; slug vem do nome, duplicada é recusada e ALUNO recebe 403', async () => {
    const admin = await usuarioLogado('ADMIN')
    const resposta = await api().post('/api/modalidades').set(bearer(admin.token)).send(novaModalidade).expect(201)
    expect(resposta.body.modalidade).toMatchObject({ slug: 'tenis-de-mesa', inscricoesAbertas: true, situacao: 'breve', turmas: [] })
    expect(await prisma.logAuditoria.count({ where: { acao: 'MODALIDADE_CRIADA' } })).toBe(1)

    const duplicada = await api().post('/api/modalidades').set(bearer(admin.token)).send(novaModalidade).expect(409)
    expect(duplicada.body.erro.campos).toHaveProperty('nome')

    const aluno = await usuarioLogado()
    await api().post('/api/modalidades').set(bearer(aluno.token)).send({ ...novaModalidade, nome: 'Outra' }).expect(403)
  })

  it('turma de modalidade nova com o mesmo prefixo ganha código próprio', async () => {
    await modalidade()
    const admin = await usuarioLogado('ADMIN')
    await api().post('/api/modalidades').set(bearer(admin.token)).send({ ...novaModalidade, nome: 'Natação Adaptada' }).expect(201)
    await api().post('/api/modalidades/natacao/turmas').set(bearer(admin.token)).send(novaTurma).expect(201)
    const resposta = await api()
      .post('/api/modalidades/natacao-adaptada/turmas')
      .set(bearer(admin.token))
      .send({ ...novaTurma, local: 'Piscina Coberta' })
      .expect(201)
    expect(resposta.body.turma.codigo).toBe('nat-d-2')
  })

  it('inscrições encerradas: catálogo mostra "encerrada" e nova inscrição é recusada', async () => {
    const turma = await criarTurma({ modalidadeSlug: 'basquete' })
    const admin = await usuarioLogado('ADMIN')
    await api().patch('/api/modalidades/basquete').set(bearer(admin.token)).send({ inscricoesAbertas: false }).expect(200)

    const catalogo = await api().get('/api/modalidades/basquete').expect(200)
    expect(catalogo.body.modalidade).toMatchObject({ inscricoesAbertas: false, situacao: 'encerrada' })
    expect(catalogo.body.modalidade.turmas[0].situacao).toBe('encerrada')

    const aluno = await usuarioLogado()
    const recusa = await api().post('/api/inscricoes').set(bearer(aluno.token)).send({ turmaId: turma.id, aceiteRegulamento: true }).expect(409)
    expect(recusa.body.erro.codigo).toBe('INSCRICOES_ENCERRADAS')

    await api().patch('/api/modalidades/basquete').set(bearer(admin.token)).send({ inscricoesAbertas: true }).expect(200)
    await api().post('/api/inscricoes').set(bearer(aluno.token)).send({ turmaId: turma.id, aceiteRegulamento: true }).expect(201)
    expect(await prisma.logAuditoria.count({ where: { acao: 'MODALIDADE_ATUALIZADA' } })).toBe(2)
  })
})

describe('administração de papéis (RF-01.4)', () => {
  it('só ADMIN altera papel; a troca revoga as sessões do usuário', async () => {
    const admin = await usuarioLogado('ADMIN')
    const aluno = await usuarioLogado()

    await api().patch(`/api/admin/usuarios/${admin.usuario.id}/papel`).set(bearer(aluno.token)).send({ papel: 'ADMIN' }).expect(403)

    // RN-05: para virar representante, o usuário precisa de uma atlética.
    await api().patch(`/api/admin/usuarios/${aluno.usuario.id}/papel`).set(bearer(admin.token)).send({ papel: 'ATLETICA' }).expect(400)
    const atletica = await prisma.atletica.create({ data: { nome: 'Atlética Teste' } })
    const resposta = await api()
      .patch(`/api/admin/usuarios/${aluno.usuario.id}/papel`)
      .set(bearer(admin.token))
      .send({ papel: 'ATLETICA', atleticaId: atletica.id })
      .expect(200)
    expect(resposta.body.usuario.papel).toBe('ATLETICA')
    expect(await prisma.sessao.count({ where: { usuarioId: aluno.usuario.id, revogadaEm: null } })).toBe(0)
  })

  it('ADMIN não pode rebaixar a si mesmo', async () => {
    const admin = await usuarioLogado('ADMIN')
    await api().patch(`/api/admin/usuarios/${admin.usuario.id}/papel`).set(bearer(admin.token)).send({ papel: 'ALUNO' }).expect(409)
  })
})
