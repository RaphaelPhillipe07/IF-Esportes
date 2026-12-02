import { beforeEach, describe, expect, it } from 'vitest'
import { mascararMatricula, mascararNome } from '../src/lib/anonimizacao.js'
import { gerarCsv } from '../src/lib/csv.js'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, criarTurma, limparBanco, usuarioLogado } from './helpers.js'

beforeEach(limparBanco)

describe('CSV (RF-08.1)', () => {
  it('usa ";" e BOM, escapa aspas e neutraliza fórmulas (CSV injection)', () => {
    const csv = gerarCsv(['Nome', 'Obs'], [['=HYPERLINK("http://x")', 'texto; com "aspas"']])
    expect(csv.startsWith('﻿Nome;Obs\r\n')).toBe(true)
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`)
    expect(csv).toContain('"texto; com ""aspas"""')
  })
})

describe('relatórios da coordenação (RF-07 / RF-08)', () => {
  it('indicadores e ocupação conferem com a base', async () => {
    const turma = await criarTurma({ capacidade: 2, dias: ['SEG'], horaInicio: '18:00', horaFim: '19:00' })
    const [a, b, c] = await Promise.all([usuarioLogado(), usuarioLogado(), usuarioLogado()])
    for (const { token } of [a, b, c]) {
      await api().post('/api/inscricoes').set(bearer(token)).send({ turmaId: turma.id, aceiteRegulamento: true }).expect(201)
    }
    const admin = await usuarioLogado('ADMIN')
    const { body } = await api().get('/api/relatorios/painel?semestre=2026.2').set(bearer(admin.token)).expect(200)
    expect(body.painel.indicadores).toMatchObject({ inscricoes: 3, ocupacaoMedia: 100, turmasLotadas: 1, fila: 1 })
    expect(body.painel.ocupacaoPorHorario).toEqual([{ label: '18h', value: 100 }])

    const fila = await api().get('/api/relatorios/fila').set(bearer(admin.token)).expect(200)
    expect(fila.body.fila[0]).toMatchObject({ posicao: 1 })
  })

  it('só ADMIN exporta, e a exportação fica na auditoria (RF-08.3)', async () => {
    const atletica = await usuarioLogado('ATLETICA')
    await api().get('/api/relatorios/exportar/inscritos').set(bearer(atletica.token)).expect(403)

    const admin = await usuarioLogado('ADMIN')
    const resposta = await api().get('/api/relatorios/exportar/inscritos').set(bearer(admin.token)).expect(200)
    expect(resposta.headers['content-type']).toContain('text/csv')
    expect(resposta.headers['content-disposition']).toMatch(/attachment; filename="if-esportes-inscritos-/)
    expect(resposta.text.split('\r\n')[0]).toBe('﻿Aluno;Matrícula;Modalidade;Turma;Horário;Status;Solicitada em')

    const log = await prisma.logAuditoria.findFirstOrThrow({ where: { acao: 'EXPORTACAO_CSV' } })
    expect(log).toMatchObject({ usuarioId: admin.usuario.id, entidadeId: 'inscritos' })
  })
})

describe('anonimização de relatórios (R-02 / LGPD)', () => {
  it('mascara nome e matrícula preservando o mínimo para conferência', () => {
    expect(mascararNome('Marina Cavalcante')).toBe('Marina C.')
    expect(mascararNome('Ana')).toBe('Ana')
    expect(mascararMatricula('2023110405')).toBe('202***05')
    expect(mascararMatricula('12345')).toBe('*****')
  })

  it('aplica a máscara em inscritos, fila e CSV, e registra a versão na auditoria', async () => {
    const turma = await criarTurma({ capacidade: 1 })
    const [a, b] = await Promise.all([usuarioLogado(), usuarioLogado()])
    for (const { token } of [a, b]) {
      await api().post('/api/inscricoes').set(bearer(token)).send({ turmaId: turma.id, aceiteRegulamento: true }).expect(201)
    }
    const admin = await usuarioLogado('ADMIN')

    // Sem o parâmetro, o comportamento atual é preservado.
    const normal = await api().get('/api/relatorios/inscritos').set(bearer(admin.token)).expect(200)
    expect(JSON.stringify(normal.body)).toContain(a.usuario.nome)

    const inscritos = await api().get('/api/relatorios/inscritos?anonimizar=true').set(bearer(admin.token)).expect(200)
    expect(inscritos.body.inscritos).toHaveLength(2)
    for (const linha of inscritos.body.inscritos as { aluno: string; matricula: string }[]) {
      expect(linha.matricula).toContain('***')
    }
    expect(JSON.stringify(inscritos.body)).not.toContain(a.usuario.nome)

    const fila = await api().get('/api/relatorios/fila?anonimizar=true').set(bearer(admin.token)).expect(200)
    expect(fila.body.fila[0]).toMatchObject({
      aluno: mascararNome(b.usuario.nome),
      matricula: mascararMatricula(b.usuario.matricula),
    })

    const csv = await api().get('/api/relatorios/exportar/inscritos?anonimizar=true').set(bearer(admin.token)).expect(200)
    expect(csv.text.split('\r\n')[0]).toContain('Aluno (anonimizado);Matrícula (anonimizada)')
    expect(csv.text).not.toContain(a.usuario.nome)
    expect(csv.text).not.toContain(a.usuario.matricula)

    const log = await prisma.logAuditoria.findFirstOrThrow({
      where: { acao: 'EXPORTACAO_CSV', entidadeId: 'inscritos' },
      orderBy: { criadoEm: 'desc' },
    })
    expect(log.detalhes).toMatchObject({ anonimizado: true })
  })
})
