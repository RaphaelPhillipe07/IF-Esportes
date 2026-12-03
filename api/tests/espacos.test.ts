import { beforeEach, describe, expect, it } from 'vitest'
import { agoraLocal, diaDaSemana, somarDias } from '../src/lib/calendario.js'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, criarTurma, limparBanco, usuarioLogado } from './helpers.js'

beforeEach(limparBanco)

describe('espaços e reservas (RF-13)', () => {
  it('só ADMIN cadastra; reserva bloqueia conflito com aula e com outra reserva', async () => {
    const admin = await usuarioLogado('ADMIN')
    const atletica = await usuarioLogado('ATLETICA')
    const dados = { nome: 'Quadra Teste', tipo: 'Quadra', capacidade: 60, responsavel: 'Coordenação' }
    await api().post('/api/espacos').set(bearer(atletica.token)).send(dados).expect(403)
    const { body } = await api().post('/api/espacos').set(bearer(admin.token)).send(dados).expect(201)
    const espacoId = body.espaco.id

    const amanha = somarDias(agoraLocal().data, 1)
    await criarTurma({ local: 'Quadra Teste', dias: [diaDaSemana(amanha)], horaInicio: '17:00', horaFim: '19:00' })

    const reservar = (horaInicio: string, horaFim: string, token = atletica.token) =>
      api().post(`/api/espacos/${espacoId}/reservas`).set(bearer(token)).send({ data: amanha, horaInicio, horaFim, finalidade: 'Treino extra da equipe' })

    const aula = await reservar('18:00', '20:00').expect(409)
    expect(aula.body.erro.codigo).toBe('CONFLITO_COM_AULA')

    await reservar('19:00', '20:30').expect(201) // encosta no fim da aula: sem conflito
    const repetida = await reservar('20:00', '21:00', admin.token).expect(409)
    expect(repetida.body.erro.codigo).toBe('CONFLITO_COM_RESERVA')

    const agenda = await api().get(`/api/espacos/${espacoId}/agenda?semana=${amanha}`).set(bearer(atletica.token)).expect(200)
    const dia = agenda.body.agenda.dias.find((item: { data: string }) => item.data === amanha)
    expect(dia.itens.map((item: { tipo: string }) => item.tipo)).toEqual(['aula', 'reserva'])
  })

  it('não reserva no passado; só quem reservou ou ADMIN cancela', async () => {
    const admin = await usuarioLogado('ADMIN')
    const espaco = await prisma.espaco.create({ data: { nome: 'Sala Teste', tipo: 'Sala', capacidade: 20, responsavel: 'Coordenação' } })
    const ontem = somarDias(agoraLocal().data, -1)
    await api().post(`/api/espacos/${espaco.id}/reservas`).set(bearer(admin.token)).send({ data: ontem, horaInicio: '10:00', horaFim: '11:00', finalidade: 'Reunião' }).expect(400)

    const atletica = await usuarioLogado('ATLETICA')
    const daquiDois = somarDias(agoraLocal().data, 2)
    const reserva = await api()
      .post(`/api/espacos/${espaco.id}/reservas`)
      .set(bearer(atletica.token))
      .send({ data: daquiDois, horaInicio: '10:00', horaFim: '11:00', finalidade: 'Reunião da atlética' })
      .expect(201)
    const outra = await usuarioLogado('ATLETICA')
    await api().post(`/api/espacos/reservas/${reserva.body.reserva.id}/cancelar`).set(bearer(outra.token)).expect(403)
    await api().post(`/api/espacos/reservas/${reserva.body.reserva.id}/cancelar`).set(bearer(admin.token)).expect(204)
  })
})
