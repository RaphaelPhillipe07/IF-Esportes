import { beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, limparBanco, usuarioLogado } from './helpers.js'

beforeEach(limparBanco)

async function representante(nome: string) {
  const atletica = await prisma.atletica.create({ data: { nome } })
  const usuario = await usuarioLogado('ATLETICA')
  await prisma.usuario.update({ where: { id: usuario.usuario.id }, data: { atleticaId: atletica.id } })
  return { ...usuario, atletica }
}

describe('loja da atlética (RF-14)', () => {
  it('estoque nunca fica negativo, alerta de mínimo e outra atlética não mexe', async () => {
    const aguia = await representante('Águia')
    const { body } = await api()
      .post('/api/loja/produtos')
      .set(bearer(aguia.token))
      .send({ nome: 'Camisa de jogo', categoria: 'Camisas', precoCentavos: 8990, estoque: 5, estoqueMinimo: 3 })
      .expect(201)
    const id = body.produto.id

    const venda = await api().patch(`/api/loja/produtos/${id}`).set(bearer(aguia.token)).send({ movimento: -3 }).expect(200)
    expect(venda.body.produto).toMatchObject({ estoque: 2, estoqueBaixo: true })
    const semSaldo = await api().patch(`/api/loja/produtos/${id}`).set(bearer(aguia.token)).send({ movimento: -5 }).expect(409)
    expect(semSaldo.body.erro.codigo).toBe('ESTOQUE_INSUFICIENTE')

    const falcao = await representante('Falcão')
    await api().patch(`/api/loja/produtos/${id}`).set(bearer(falcao.token)).send({ movimento: 10 }).expect(403)
    expect((await api().get('/api/loja').set(bearer(falcao.token)).expect(200)).body.loja.produtos).toHaveLength(0)
  })

  it('encomenda só avança aberta → fechada → entregue; material empresta e devolve', async () => {
    const aguia = await representante('Águia')
    const produto = await prisma.produto.create({ data: { atleticaId: aguia.atletica.id, nome: 'Camisa', categoria: 'Camisas', precoCentavos: 8990 } })
    const { body } = await api()
      .post('/api/loja/encomendas')
      .set(bearer(aguia.token))
      .send({ produtoId: produto.id, quantidade: 18, personalizacao: 'Nome + número', prazo: '2026-12-20' })
      .expect(201)
    const encomenda = body.encomenda.id
    await api().patch(`/api/loja/encomendas/${encomenda}`).set(bearer(aguia.token)).send({ status: 'ENTREGUE' }).expect(409)
    await api().patch(`/api/loja/encomendas/${encomenda}`).set(bearer(aguia.token)).send({ status: 'FECHADA' }).expect(200)
    await api().patch(`/api/loja/encomendas/${encomenda}`).set(bearer(aguia.token)).send({ status: 'ENTREGUE' }).expect(200)

    const material = await api().post('/api/loja/materiais').set(bearer(aguia.token)).send({ nome: 'Bolas de futsal', quantidade: 6, responsavel: 'Ricardo Alves' }).expect(201)
    const mid = material.body.material.id
    await api().post(`/api/loja/materiais/${mid}/emprestar`).set(bearer(aguia.token)).send({ para: 'Águia Futsal B' }).expect(204)
    await api().post(`/api/loja/materiais/${mid}/emprestar`).set(bearer(aguia.token)).send({ para: 'Outra equipe' }).expect(409)
    await api().post(`/api/loja/materiais/${mid}/devolver`).set(bearer(aguia.token)).expect(204)
    expect((await prisma.material.findUniqueOrThrow({ where: { id: mid } })).status).toBe('DISPONIVEL')
  })

  it('aluno não acessa a loja', async () => {
    const aluno = await usuarioLogado()
    await api().get('/api/loja').set(bearer(aluno.token)).expect(403)
  })
})
