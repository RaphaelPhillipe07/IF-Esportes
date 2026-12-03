import { beforeEach, describe, expect, it } from 'vitest'
import type { DiaSemana } from '../src/generated/prisma/enums.js'
import { agoraLocal, diaDaSemana, paraData, somarDias } from '../src/lib/calendario.js'
import { caixaDeSaidaTeste } from '../src/lib/email.js'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, criarTurma, limparBanco, usuarioLogado } from './helpers.js'

const TODOS_OS_DIAS: DiaSemana[] = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']

const hhmm = (totalMin: number) => {
  const limitado = Math.min(Math.max(totalMin, 0), 23 * 60 + 59)
  return `${String(Math.floor(limitado / 60)).padStart(2, '0')}:${String(limitado % 60).padStart(2, '0')}`
}
const minutosAgora = () => {
  const [h, m] = agoraLocal().hora.split(':').map(Number)
  return h * 60 + m
}

async function alunoAtivo(turmaId: string) {
  const aluno = await usuarioLogado()
  const inscricao = await prisma.inscricao.create({
    data: { usuarioId: aluno.usuario.id, turmaId, status: 'ATIVA', aceiteRegulamentoEm: new Date(), homologadaEm: new Date() },
  })
  return { ...aluno, inscricao }
}

const chamada = (token: string, turmaId: string, data: string, registros: { usuarioId: string; status: 'PRESENTE' | 'FALTA' }[]) =>
  api().put(`/api/turmas/${turmaId}/chamada`).set(bearer(token)).send({ data, registros })

beforeEach(limparBanco)

describe('check-in do aluno (RF-11.1)', () => {
  it('confirma presença dentro da janela e só uma vez por encontro', async () => {
    const agora = minutosAgora()
    const turma = await criarTurma({ dias: [agoraLocal().diaSemana], horaInicio: hhmm(agora - 10), horaFim: hhmm(agora + 60) })
    const aluno = await alunoAtivo(turma.id)

    const resposta = await api().post('/api/presencas/checkin').set(bearer(aluno.token)).send({ turmaId: turma.id }).expect(201)
    expect(resposta.body.presenca.status).toBe('PRESENTE')

    const repetido = await api().post('/api/presencas/checkin').set(bearer(aluno.token)).send({ turmaId: turma.id }).expect(409)
    expect(repetido.body.erro.codigo).toBe('JA_REGISTRADO')
  })

  it('recusa check-in em turma sem aula hoje e de quem não tem inscrição homologada', async () => {
    const amanha = diaDaSemana(somarDias(agoraLocal().data, 1))
    const turma = await criarTurma({ dias: [amanha] })
    const aluno = await alunoAtivo(turma.id)
    const semAula = await api().post('/api/presencas/checkin').set(bearer(aluno.token)).send({ turmaId: turma.id }).expect(409)
    expect(semAula.body.erro.codigo).toBe('FORA_DA_JANELA')

    const outra = await criarTurma({})
    await api().post('/api/presencas/checkin').set(bearer(aluno.token)).send({ turmaId: outra.id }).expect(403)
  })
})

describe('chamada pela coordenação (RF-11.2)', () => {
  it('só ADMIN registra; não aceita data futura nem dia sem aula', async () => {
    const hoje = agoraLocal().data
    const turma = await criarTurma({ dias: [agoraLocal().diaSemana] })
    const aluno = await alunoAtivo(turma.id)
    const admin = await usuarioLogado('ADMIN')
    const registros = [{ usuarioId: aluno.usuario.id, status: 'PRESENTE' as const }]

    await chamada(aluno.token, turma.id, hoje, registros).expect(403)
    await chamada(admin.token, turma.id, somarDias(hoje, 7), registros).expect(400)
    const diaErrado = await chamada(admin.token, turma.id, somarDias(hoje, -1), registros).expect(400)
    expect(diaErrado.body.erro.codigo).toBe('SEM_AULA_NA_DATA')

    const ok = await chamada(admin.token, turma.id, hoje, registros).expect(200)
    expect(ok.body.resultado).toMatchObject({ presentes: 1, faltas: 0 })

    const lista = await api().get(`/api/turmas/${turma.id}/chamada?data=${hoje}`).set(bearer(admin.token)).expect(200)
    expect(lista.body.chamada.alunos[0]).toMatchObject({ status: 'PRESENTE', origem: 'CHAMADA' })
  })
})

describe('RN-07 — alerta e desligamento por frequência', () => {
  it('alerta abaixo de 75%, desliga se continuar abaixo e promove a fila', async () => {
    const hoje = agoraLocal().data
    const datas = [5, 4, 3, 2, 1].map((atras) => somarDias(hoje, -atras)) // da mais antiga à mais recente
    const turma = await criarTurma({ dias: TODOS_OS_DIAS, capacidade: 1 })
    const aluno = await alunoAtivo(turma.id)
    const espera = await usuarioLogado()
    await prisma.inscricao.create({ data: { usuarioId: espera.usuario.id, turmaId: turma.id, status: 'FILA', aceiteRegulamentoEm: new Date() } })
    const admin = await usuarioLogado('ADMIN')
    const marcar = (data: string, status: 'PRESENTE' | 'FALTA') => chamada(admin.token, turma.id, data, [{ usuarioId: aluno.usuario.id, status }])

    // 1 presença e 3 faltas = 25% → alerta
    await marcar(datas[0], 'PRESENTE').expect(200)
    await marcar(datas[1], 'FALTA').expect(200)
    await marcar(datas[2], 'FALTA').expect(200)
    const quarta = await marcar(datas[3], 'FALTA').expect(200)
    expect(quarta.body.resultado.alertas).toHaveLength(1)
    expect(caixaDeSaidaTeste.some((email) => email.assunto.includes('frequência abaixo'))).toBe(true)

    // O alerta foi dado antes do próximo encontro e a frequência continua baixa → desligamento.
    await prisma.inscricao.update({ where: { id: aluno.inscricao.id }, data: { alertaFrequenciaEm: paraData(datas[3]) } })
    const quinta = await marcar(datas[4], 'FALTA').expect(200)
    expect(quinta.body.resultado.desligados).toHaveLength(1)
    expect(quinta.body.resultado.promovidosDaFila).toBe(1)

    const inscricao = await prisma.inscricao.findUniqueOrThrow({ where: { id: aluno.inscricao.id } })
    expect(inscricao.status).toBe('CANCELADA')
    expect(inscricao.motivoCancelamento).toContain('RN-07')
    expect(await prisma.inscricao.count({ where: { usuarioId: espera.usuario.id, status: 'PENDENTE' } })).toBe(1)
  })

  it('falta justificada sai da conta e pode retirar o alerta (RF-11.3)', async () => {
    const hoje = agoraLocal().data
    const turma = await criarTurma({ dias: TODOS_OS_DIAS })
    const aluno = await alunoAtivo(turma.id)
    const admin = await usuarioLogado('ADMIN')
    const marcar = (atras: number, status: 'PRESENTE' | 'FALTA') =>
      chamada(admin.token, turma.id, somarDias(hoje, -atras), [{ usuarioId: aluno.usuario.id, status }])

    await marcar(4, 'PRESENTE').expect(200)
    await marcar(3, 'PRESENTE').expect(200)
    await marcar(2, 'FALTA').expect(200)
    const alerta = await marcar(1, 'FALTA').expect(200) // 50% → alerta
    expect(alerta.body.resultado.alertas).toHaveLength(1)

    const minhas = await api().get('/api/presencas/minhas').set(bearer(aluno.token)).expect(200)
    const falta = minhas.body.turmas[0].registros.find((registro: { status: string }) => registro.status === 'FALTA')

    const outro = await usuarioLogado()
    await api().post(`/api/presencas/${falta.id}/justificar`).set(bearer(outro.token)).send({ justificativa: 'Consulta médica' }).expect(403)

    const justificada = await api()
      .post(`/api/presencas/${falta.id}/justificar`)
      .set(bearer(aluno.token))
      .send({ justificativa: 'Consulta médica marcada', anexoUrl: 'https://exemplo.com/atestado.pdf' })
      .expect(200)
    expect(justificada.body.presenca.frequencia).toMatchObject({ presentes: 2, faltas: 1, justificadas: 1, percentual: 67 })

    // A chamada não sobrescreve uma falta já justificada pelo aluno.
    await marcar(2, 'FALTA').expect(200)
    const depois = await prisma.presenca.findUniqueOrThrow({ where: { id: falta.id } })
    expect(depois.status).toBe('JUSTIFICADA')
  })
})

describe('RF-03.5 — cancelamento com 24h de antecedência', () => {
  it('bloqueia o aluno a menos de 24h do treino; a coordenação pode cancelar', async () => {
    const turma = await criarTurma({ dias: TODOS_OS_DIAS }) // sempre tem treino nas próximas 24h
    const aluno = await alunoAtivo(turma.id)

    const bloqueado = await api().post(`/api/inscricoes/${aluno.inscricao.id}/cancelar`).set(bearer(aluno.token)).send({}).expect(409)
    expect(bloqueado.body.erro.codigo).toBe('CANCELAMENTO_FORA_DO_PRAZO')

    const admin = await usuarioLogado('ADMIN')
    await api().post(`/api/inscricoes/${aluno.inscricao.id}/cancelar`).set(bearer(admin.token)).send({ motivo: 'Pedido do aluno' }).expect(200)
  })

  it('permite cancelar quando o próximo treino está a mais de 24h', async () => {
    const daquiATresDias = diaDaSemana(somarDias(agoraLocal().data, 3))
    const turma = await criarTurma({ dias: [daquiATresDias] })
    const aluno = await alunoAtivo(turma.id)
    await api().post(`/api/inscricoes/${aluno.inscricao.id}/cancelar`).set(bearer(aluno.token)).send({}).expect(200)
  })
})
