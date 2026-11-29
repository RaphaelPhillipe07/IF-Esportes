import { beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, limparBanco, usuarioLogado } from './helpers.js'

beforeEach(limparBanco)

const publicacao = (extra: Record<string, unknown> = {}) => ({
  titulo: 'Treinos de futsal mudam de horário',
  categoria: 'COMUNICADO',
  resumo: 'Os treinos de futsal passam a acontecer às 19h a partir da próxima semana.',
  conteudo: 'A coordenação informa que os treinos de futsal passam para as 19h, no ginásio, a partir da próxima semana.',
  ...extra,
})

describe('notícias e editais (RF-06)', () => {
  it('rascunho não aparece ao público; publicado sim, com autoria', async () => {
    const atletica = await usuarioLogado('ATLETICA')
    const rascunho = await api().post('/api/noticias').set(bearer(atletica.token)).send(publicacao()).expect(201)
    expect(rascunho.body.noticia.status).toBe('RASCUNHO')
    expect((await api().get('/api/noticias').expect(200)).body.noticias).toHaveLength(0)
    await api().get(`/api/noticias/${rascunho.body.noticia.slug}`).expect(404)

    await api().patch(`/api/noticias/${rascunho.body.noticia.slug}`).set(bearer(atletica.token)).send({ publicar: true }).expect(200)
    const lista = (await api().get('/api/noticias?busca=futsal').expect(200)).body.noticias
    expect(lista).toHaveLength(1)
    expect(lista[0].publicadaEm).toBeTruthy()
  })

  it('edital e destaque são da coordenação; só um destaque por vez (RF-06.4)', async () => {
    const atletica = await usuarioLogado('ATLETICA')
    const admin = await usuarioLogado('ADMIN')
    await api().post('/api/noticias').set(bearer(atletica.token)).send(publicacao({ categoria: 'EDITAL' })).expect(403)
    await api().post('/api/noticias').set(bearer(atletica.token)).send(publicacao({ publicar: true, destaque: true })).expect(403)

    await api().post('/api/noticias').set(bearer(admin.token)).send(publicacao({ titulo: 'Primeira em destaque', publicar: true, destaque: true })).expect(201)
    await api().post('/api/noticias').set(bearer(admin.token)).send(publicacao({ titulo: 'Segunda em destaque', publicar: true, destaque: true })).expect(201)
    const destaques = await prisma.noticia.findMany({ where: { destaque: true } })
    expect(destaques.map((item) => item.titulo)).toEqual(['Segunda em destaque'])
  })

  it('anexo precisa ser link http/https (RF-06.5) e atlética não edita publicação alheia', async () => {
    const admin = await usuarioLogado('ADMIN')
    const invalido = await api()
      .post('/api/noticias')
      .set(bearer(admin.token))
      .send(publicacao({ anexos: [{ titulo: 'Edital', url: 'javascript:alert(1)' }] }))
      .expect(400)
    expect(invalido.body.erro.codigo).toBe('DADOS_INVALIDOS')

    const criada = await api()
      .post('/api/noticias')
      .set(bearer(admin.token))
      .send(publicacao({ publicar: true, anexos: [{ titulo: 'Edital (PDF)', url: 'https://www.ifal.edu.br/edital.pdf' }] }))
      .expect(201)
    expect(criada.body.noticia.anexos).toHaveLength(1)

    const atletica = await usuarioLogado('ATLETICA')
    await api().patch(`/api/noticias/${criada.body.noticia.slug}`).set(bearer(atletica.token)).send({ titulo: 'Título trocado por outro' }).expect(403)
  })
})
