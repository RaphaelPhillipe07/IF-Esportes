import { beforeEach, describe, expect, it } from 'vitest'
import { agoraLocal, somarDias } from '../src/lib/calendario.js'
import { prisma } from '../src/lib/prisma.js'
import { chaveEliminatoria, chavePontosCorridos, classificar } from '../src/modules/torneios/chave.js'
import { api, bearer, criarUsuario, limparBanco, usuarioLogado } from './helpers.js'

describe('regras de chave e classificação', () => {
  it('eliminatória com 5 equipes completa para 8 com byes que avançam direto', () => {
    const { jogos, avancosPorBye } = chaveEliminatoria(['a', 'b', 'c', 'd', 'e'])
    expect(avancosPorBye).toHaveLength(3)
    expect(jogos.filter((jogo) => jogo.rodada === 1)).toHaveLength(1) // só d x e na 1ª rodada
    expect(jogos.filter((jogo) => jogo.fase === 'Semifinais')).toHaveLength(2)
    expect(jogos.filter((jogo) => jogo.fase === 'Final')).toHaveLength(1)
  })

  it('pontos corridos: todos se enfrentam uma vez', () => {
    const jogos = chavePontosCorridos(['a', 'b', 'c', 'd', 'e'])
    expect(jogos).toHaveLength(10)
    const pares = new Set(jogos.map((jogo) => [jogo.equipeAId, jogo.equipeBId].sort().join('-')))
    expect(pares.size).toBe(10)
  })

  it('classifica por pontos, saldo e gols pró', () => {
    const equipes = [
      { id: 'a', nome: 'A' },
      { id: 'b', nome: 'B' },
      { id: 'c', nome: 'C' },
    ]
    const tabela = classificar(equipes, [
      { equipeAId: 'a', equipeBId: 'b', placarA: 2, placarB: 0 },
      { equipeAId: 'b', equipeBId: 'c', placarA: 1, placarB: 1 },
      { equipeAId: 'c', equipeBId: 'a', placarA: 3, placarB: 1 },
    ])
    expect(tabela.map((linha) => [linha.equipe, linha.pts, linha.sg])).toEqual([
      ['C', 4, 2],
      ['A', 3, 0],
      ['B', 1, -2],
    ])
  })
})

beforeEach(limparBanco)

/** Atlética + representante logado + equipe de futsal com `atletas` integrantes. */
async function atleticaComEquipe(nome: string, atletas = 8) {
  const atletica = await prisma.atletica.create({ data: { nome } })
  const representante = await usuarioLogado('ATLETICA')
  await prisma.usuario.update({ where: { id: representante.usuario.id }, data: { atleticaId: atletica.id } })
  const futsal = await prisma.modalidade.upsert({
    where: { slug: 'futsal' },
    update: {},
    create: { slug: 'futsal', nome: 'Futsal', categoria: 'COLETIVA', descricao: 'Teste', local: 'Ginásio', instrutor: 'Prof. Teste' },
  })
  const equipe = await prisma.equipe.create({
    data: { nome: `${nome} FC`, atleticaId: atletica.id, modalidadeId: futsal.id, genero: 'MASCULINO', tecnico: 'Técnico' },
  })
  for (let i = 0; i < atletas; i++) {
    const atleta = await criarUsuario()
    await prisma.equipeAtleta.create({ data: { equipeId: equipe.id, usuarioId: atleta.id, modalidadeId: futsal.id } })
  }
  return { atletica, representante, equipe, futsal }
}

const hoje = () => agoraLocal().data
const novoTorneio = (formato = 'ELIMINATORIA') => ({
  nome: 'Copa de Teste',
  modalidadeSlug: 'futsal',
  descricao: 'Torneio de teste com regras de eliminatória.',
  local: 'Ginásio',
  inicio: somarDias(hoje(), 10),
  fim: somarDias(hoje(), 12),
  inscricoesAte: somarDias(hoje(), 5),
  formato,
})

describe('torneios por equipes (RF-04)', () => {
  it('atlética cria, inscreve equipes, aprova, gera a chave e homologa com avanço do vencedor', async () => {
    const organizadora = await atleticaComEquipe('Águia')
    const outra = await atleticaComEquipe('Falcão')

    const criado = await api().post('/api/torneios').set(bearer(organizadora.representante.token)).send(novoTorneio()).expect(201)
    const slug = criado.body.torneio.slug
    expect(criado.body.torneio).toMatchObject({ organizador: 'Águia', status: 'abertas', inscricoesAbertas: true })

    // Representante só inscreve equipe da própria atlética.
    await api().post(`/api/torneios/${slug}/equipes`).set(bearer(organizadora.representante.token)).send({ equipeId: outra.equipe.id }).expect(403)

    for (const { representante, equipe } of [organizadora, outra]) {
      await api().post(`/api/torneios/${slug}/equipes`).set(bearer(representante.token)).send({ equipeId: equipe.id }).expect(201)
    }

    // Só a organização aprova.
    const detalhe = await api().get(`/api/torneios/${slug}`).set(bearer(organizadora.representante.token)).expect(200)
    const pendentes = detalhe.body.torneio.inscricoesEquipes
    await api().post(`/api/torneios/${slug}/equipes/${pendentes[0].id}/decidir`).set(bearer(outra.representante.token)).send({ aprovar: true }).expect(403)
    for (const inscricao of pendentes) {
      await api().post(`/api/torneios/${slug}/equipes/${inscricao.id}/decidir`).set(bearer(organizadora.representante.token)).send({ aprovar: true }).expect(200)
    }

    const chave = await api().post(`/api/torneios/${slug}/chave`).set(bearer(organizadora.representante.token)).expect(200)
    const [final] = chave.body.torneio.partidas
    expect(final.fase).toBe('Final')

    // RN-09: só ADMIN e ATLETICA homologam resultado.
    const aluno = await usuarioLogado()
    await api()
      .patch(`/api/partidas/${final.id}`)
      .set(bearer(aluno.token))
      .send({ placarA: 3, placarB: 1, status: 'HOMOLOGADA' })
      .expect(403)

    // Visitante não vê a chave antes da publicação.
    expect((await api().get(`/api/torneios/${slug}`).expect(200)).body.torneio.partidas).toHaveLength(0)

    // Eliminatória não aceita empate na homologação.
    await api().patch(`/api/partidas/${final.id}`).set(bearer(organizadora.representante.token)).send({ placarA: 1, placarB: 1, status: 'HOMOLOGADA' }).expect(409)
    const homologada = await api()
      .patch(`/api/partidas/${final.id}`)
      .set(bearer(organizadora.representante.token))
      .send({ placarA: 3, placarB: 1, status: 'HOMOLOGADA' })
      .expect(200)
    expect(homologada.body.torneio.classificacao[0]).toMatchObject({ pos: 1, pts: 3, sg: 2 })
  })

  it('RN-03: alterar resultado homologado exige justificativa e registra antes/depois', async () => {
    const organizadora = await atleticaComEquipe('Águia')
    const outra = await atleticaComEquipe('Coruja')
    const admin = await usuarioLogado('ADMIN')
    const torneio = await api().post('/api/torneios').set(bearer(admin.token)).send({ ...novoTorneio('PONTOS_CORRIDOS'), nome: 'Liga de Teste' }).expect(201)
    const slug = torneio.body.torneio.slug
    for (const { representante, equipe } of [organizadora, outra]) {
      await api().post(`/api/torneios/${slug}/equipes`).set(bearer(representante.token)).send({ equipeId: equipe.id }).expect(201)
    }
    const { body } = await api().get(`/api/torneios/${slug}`).set(bearer(admin.token))
    for (const inscricao of body.torneio.inscricoesEquipes) {
      await api().post(`/api/torneios/${slug}/equipes/${inscricao.id}/decidir`).set(bearer(admin.token)).send({ aprovar: true }).expect(200)
    }
    const chave = await api().post(`/api/torneios/${slug}/chave`).set(bearer(admin.token)).expect(200)
    const jogo = chave.body.torneio.partidas[0]

    await api().patch(`/api/partidas/${jogo.id}`).set(bearer(admin.token)).send({ placarA: 2, placarB: 2, status: 'HOMOLOGADA' }).expect(200)
    const semMotivo = await api().patch(`/api/partidas/${jogo.id}`).set(bearer(admin.token)).send({ placarA: 3, placarB: 2, status: 'HOMOLOGADA' }).expect(409)
    expect(semMotivo.body.erro.codigo).toBe('JUSTIFICATIVA_OBRIGATORIA')

    await api()
      .patch(`/api/partidas/${jogo.id}`)
      .set(bearer(admin.token))
      .send({ placarA: 3, placarB: 2, status: 'HOMOLOGADA', justificativa: 'Gol não computado na súmula original.' })
      .expect(200)
    const log = await prisma.logAuditoria.findFirstOrThrow({ where: { acao: 'RESULTADO_ALTERADO' } })
    expect(log.detalhes).toMatchObject({ antes: { placarA: 2, placarB: 2 }, depois: { placarA: 3, placarB: 2 } })
  })

  it('RN-08: equipe fora de 8 a 14 atletas não se inscreve; atleta não joga em duas equipes da modalidade', async () => {
    const incompleta = await atleticaComEquipe('Tubarão', 5)
    const admin = await usuarioLogado('ADMIN')
    const torneio = await api().post('/api/torneios').set(bearer(admin.token)).send(novoTorneio()).expect(201)
    const resposta = await api()
      .post(`/api/torneios/${torneio.body.torneio.slug}/equipes`)
      .set(bearer(incompleta.representante.token))
      .send({ equipeId: incompleta.equipe.id })
      .expect(409)
    expect(resposta.body.erro.codigo).toBe('ELENCO_INVALIDO')

    const outra = await atleticaComEquipe('Coruja', 1)
    const atleta = await prisma.equipeAtleta.findFirstOrThrow({ where: { equipeId: incompleta.equipe.id }, include: { usuario: true } })
    const repetido = await api()
      .post(`/api/equipes/${outra.equipe.id}/atletas`)
      .set(bearer(outra.representante.token))
      .send({ matricula: atleta.usuario.matricula })
      .expect(409)
    expect(repetido.body.erro.codigo).toBe('ATLETA_EM_OUTRA_EQUIPE')
  })
})

describe('torneios individuais', () => {
  it('aluno se inscreve sozinho; a organização define a colocação', async () => {
    const admin = await usuarioLogado('ADMIN')
    const aluno = await usuarioLogado()
    const torneio = await api()
      .post('/api/torneios')
      .set(bearer(admin.token))
      .send({ ...novoTorneio('INDIVIDUAL'), nome: 'Festival de Natação', modalidadeSlug: null })
      .expect(201)
    const slug = torneio.body.torneio.slug

    await api().post(`/api/torneios/${slug}/participar`).set(bearer(aluno.token)).send({ prova: '50 m livre' }).expect(201)
    await api().post(`/api/torneios/${slug}/participar`).set(bearer(aluno.token)).send({}).expect(409)

    const { body } = await api().get(`/api/torneios/${slug}`).set(bearer(admin.token))
    const participacao = body.torneio.participantes[0]
    const atualizado = await api()
      .patch(`/api/torneios/${slug}/participantes/${participacao.id}`)
      .set(bearer(admin.token))
      .send({ colocacao: 1, resultado: '31s20' })
      .expect(200)
    expect(atualizado.body.torneio.participantes[0]).toMatchObject({ colocacao: 1, resultado: '31s20' })
  })
})
