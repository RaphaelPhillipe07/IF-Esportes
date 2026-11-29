import { beforeEach, describe, expect, it } from 'vitest'
import { agoraLocal, paraData, somarDias } from '../src/lib/calendario.js'
import { prisma } from '../src/lib/prisma.js'
import { api, bearer, criarTurma, criarUsuario, limparBanco, usuarioLogado } from './helpers.js'

beforeEach(limparBanco)

describe('passaporte esportivo (RF-05) e ranking (RF-15)', () => {
  it('reúne frequência, torneios, medalhas e conquistas do atleta', async () => {
    const hoje = agoraLocal().data
    const aluno = await usuarioLogado()
    const turma = await criarTurma({ dias: ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'], modalidadeSlug: 'voleibol' })
    await prisma.inscricao.create({ data: { usuarioId: aluno.usuario.id, turmaId: turma.id, status: 'ATIVA', aceiteRegulamentoEm: new Date() } })
    for (let atras = 1; atras <= 4; atras++) {
      const encontro = await prisma.encontro.create({ data: { turmaId: turma.id, data: paraData(somarDias(hoje, -atras)), horaInicio: '08:00', horaFim: '09:00' } })
      await prisma.presenca.create({ data: { encontroId: encontro.id, usuarioId: aluno.usuario.id, status: 'PRESENTE', origem: 'CHAMADA' } })
    }

    // Final de eliminatória homologada: a equipe do aluno vence.
    const atletica = await prisma.atletica.create({ data: { nome: 'Atlética Teste' } })
    const [minha, rival] = await Promise.all(
      ['Minha Equipe', 'Rival'].map((nome) =>
        prisma.equipe.create({ data: { nome, atleticaId: atletica.id, modalidadeId: turma.modalidadeId, genero: 'MISTO', tecnico: 'Técnico' } }),
      ),
    )
    await prisma.equipeAtleta.create({ data: { equipeId: minha.id, usuarioId: aluno.usuario.id, modalidadeId: turma.modalidadeId } })
    const admin = await criarUsuario('ADMIN')
    const torneio = await prisma.torneio.create({
      data: {
        slug: 'copa-teste',
        nome: 'Copa Teste',
        modalidadeId: turma.modalidadeId,
        descricao: 'Teste',
        local: 'Quadra',
        inicio: paraData(somarDias(hoje, -10)),
        fim: paraData(somarDias(hoje, -9)),
        inscricoesAte: paraData(somarDias(hoje, -12)),
        formato: 'ELIMINATORIA',
        criadoPorId: admin.id,
      },
    })
    await prisma.torneioEquipe.createMany({
      data: [minha, rival].map((equipe) => ({ torneioId: torneio.id, equipeId: equipe.id, status: 'APROVADA' as const, inscritaPorId: admin.id })),
    })
    await prisma.partida.create({
      data: { torneioId: torneio.id, rodada: 1, posicao: 0, fase: 'Final', equipeAId: minha.id, equipeBId: rival.id, placarA: 3, placarB: 1, status: 'HOMOLOGADA' },
    })

    const { body } = await api().get('/api/passaporte').set(bearer(aluno.token)).expect(200)
    const passaporte = body.passaporte
    expect(passaporte.modalidadesAtivas[0].frequencia.percentual).toBe(100)
    expect(passaporte.historico[0]).toMatchObject({ nome: 'Copa Teste', resultado: 'Campeão', medalha: 'ouro' })
    expect(passaporte.medalhas).toMatchObject({ ouro: 1, prata: 0, total: 1 })
    expect(passaporte.estatisticas).toMatchObject({ treinos: 4, torneios: 1, podios: 1 })
    const conquistadas = passaporte.conquistas.filter((item: { conquistada: boolean }) => item.conquistada).map((item: { id: string }) => item.id)
    expect(conquistadas).toEqual(expect.arrayContaining(['primeiro-treino', 'assiduo', 'campeao']))

    // Ranking do mês: 10 pontos por presença no período (só as do mês atual contam).
    const mes = hoje.slice(0, 7)
    const ranking = await api().get(`/api/ranking?mes=${mes}`).set(bearer(aluno.token)).expect(200)
    const presencasNoMes = [1, 2, 3, 4].filter((atras) => somarDias(hoje, -atras).startsWith(mes)).length
    if (presencasNoMes) {
      expect(ranking.body.ranking.voce).toMatchObject({ pos: 1, pontos: presencasNoMes * 10 })
      expect(ranking.body.ranking.lideres[0].nome).toMatch(/^Usuário \S\.$/) // nome abreviado (LGPD)
    }
  })

  it('passaporte é exclusivo do aluno', async () => {
    const admin = await usuarioLogado('ADMIN')
    await api().get('/api/passaporte').set(bearer(admin.token)).expect(403)
    await api().get('/api/passaporte').expect(401)
  })
})
