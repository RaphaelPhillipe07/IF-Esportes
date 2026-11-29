import { agoraLocal, deData, paraData } from '../../lib/calendario.js'
import { naoEncontrado } from '../../lib/erros.js'
import { prisma } from '../../lib/prisma.js'
import { FREQUENCIA_MINIMA, MINIMO_DE_REGISTROS, resumoFrequencia } from '../presencas/frequencia.js'
import { statusDoTorneio } from '../torneios/torneios.service.js'
import { colocacoesDoTorneio, type Medalha } from './medalhas.js'

/** Pontos do ranking por presença registrada (RF-15.1). */
export const PONTOS_POR_TREINO = 10

const nomeCurto = (nome: string) => {
  const partes = nome.trim().split(/\s+/)
  return partes.length > 1 ? `${partes[0]} ${partes.at(-1)![0]}.` : partes[0]
}

/**
 * Passaporte esportivo (RF-05): dados, modalidades ativas com frequência,
 * histórico de torneios, medalhas, estatísticas e conquistas — tudo
 * calculado a partir de inscrições, presenças e resultados.
 */
export async function passaporte(usuarioId: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } })
  if (!usuario) throw naoEncontrado('Usuário')

  const [inscricoes, presencas, elencos, individuais] = await Promise.all([
    prisma.inscricao.findMany({ where: { usuarioId }, include: { turma: { include: { modalidade: true } } }, orderBy: { criadoEm: 'asc' } }),
    prisma.presenca.findMany({ where: { usuarioId }, include: { encontro: { include: { turma: { include: { modalidade: true } } } } } }),
    prisma.equipeAtleta.findMany({
      where: { usuarioId },
      include: {
        equipe: {
          include: {
            modalidade: true,
            inscricoes: { where: { status: 'APROVADA' }, include: { torneio: { include: { modalidade: true } } } },
          },
        },
      },
    }),
    prisma.participacaoIndividual.findMany({ where: { usuarioId }, include: { torneio: { include: { modalidade: true } } } }),
  ])

  // Modalidades ativas e frequência por turma (RF-05.1 / RF-05.4)
  const ativas = await Promise.all(
    inscricoes
      .filter((inscricao) => inscricao.status === 'ATIVA')
      .map(async (inscricao) => ({
        modalidade: { slug: inscricao.turma.modalidade.slug, nome: inscricao.turma.modalidade.nome },
        turma: inscricao.turma.nome,
        frequencia: await resumoFrequencia(prisma, usuarioId, inscricao.turmaId),
        alertaFrequencia: Boolean(inscricao.alertaFrequenciaEm),
      })),
  )

  // Histórico de torneios (RF-05.2) e medalhas (RF-05.3)
  type ItemHistorico = {
    slug: string
    nome: string
    modalidade: string
    data: string
    participacao: string
    resultado: string
    medalha: Medalha | null
  }
  const historico: ItemHistorico[] = []
  for (const elenco of elencos) {
    for (const inscricao of elenco.equipe.inscricoes) {
      const torneio = inscricao.torneio
      const colocacao = (await colocacoesDoTorneio(torneio.id)).get(elenco.equipeId)
      const status = statusDoTorneio(torneio)
      historico.push({
        slug: torneio.slug,
        nome: torneio.nome,
        modalidade: torneio.modalidade?.nome ?? elenco.equipe.modalidade.nome,
        data: deData(torneio.fim),
        participacao: `Equipe ${elenco.equipe.nome}`,
        resultado: colocacao?.rotulo ?? (status === 'encerrado' ? 'Participação' : status === 'andamento' ? 'Em andamento' : 'Inscrita'),
        medalha: colocacao?.medalha ?? null,
      })
    }
  }
  for (const item of individuais) {
    const colocacao = (await colocacoesDoTorneio(item.torneioId)).get(usuarioId)
    const status = statusDoTorneio(item.torneio)
    historico.push({
      slug: item.torneio.slug,
      nome: item.torneio.nome,
      modalidade: item.torneio.modalidade?.nome ?? 'Individual',
      data: deData(item.torneio.fim),
      participacao: item.prova ?? 'Prova individual',
      resultado: colocacao ? `${colocacao.rotulo}${item.resultado ? ` · ${item.resultado}` : ''}` : status === 'encerrado' ? 'Participação' : 'Inscrito',
      medalha: colocacao?.medalha ?? null,
    })
  }
  historico.sort((a, b) => b.data.localeCompare(a.data))
  const medalhas = historico.filter((item) => item.medalha)
  const contagem = { ouro: 0, prata: 0, bronze: 0 }
  for (const item of medalhas) contagem[item.medalha!]++

  // Estatísticas (RF-05.5)
  const treinos = presencas.filter((presenca) => presenca.status === 'PRESENTE')
  const porModalidade = new Map<string, number>()
  for (const presenca of treinos) {
    const nome = presenca.encontro.turma.modalidade.nome
    porModalidade.set(nome, (porModalidade.get(nome) ?? 0) + 1)
  }
  const estatisticas = {
    treinos: treinos.length,
    torneios: new Set(historico.map((item) => item.slug)).size,
    provas: individuais.length,
    podios: medalhas.length,
    participacaoPorModalidade: [...porModalidade.entries()].map(([modalidade, total]) => ({ modalidade, treinos: total })).sort((a, b) => b.treinos - a.treinos),
  }

  // Conquistas digitais (RF-15.2)
  const assiduo = ativas.some(
    (item) => item.frequencia.percentual !== null && item.frequencia.registros >= MINIMO_DE_REGISTROS && item.frequencia.percentual >= 90,
  )
  const conquistas = [
    { id: 'primeiro-treino', titulo: 'Primeiro treino', descricao: 'Registrou presença em um treino.', conquistada: treinos.length >= 1 },
    { id: 'assiduo', titulo: 'Assiduidade', descricao: 'Frequência de 90% ou mais em uma turma.', conquistada: assiduo },
    { id: 'maratona', titulo: 'Maratona de treinos', descricao: '20 treinos ou mais registrados.', conquistada: treinos.length >= 20 },
    { id: 'multiesportivo', titulo: 'Multiesportivo', descricao: 'Ativo em duas modalidades ou mais.', conquistada: new Set(ativas.map((a) => a.modalidade.slug)).size >= 2 },
    { id: 'estreia', titulo: 'Estreia em torneio', descricao: 'Disputou o primeiro torneio.', conquistada: historico.length >= 1 },
    { id: 'podio', titulo: 'Pódio', descricao: 'Conquistou uma medalha.', conquistada: medalhas.length >= 1 },
    { id: 'campeao', titulo: 'Campeão', descricao: 'Conquistou uma medalha de ouro.', conquistada: contagem.ouro >= 1 },
  ]

  const primeira = inscricoes[0]
  return {
    atleta: {
      nome: usuario.nome,
      matricula: usuario.matricula,
      email: usuario.email,
      curso: usuario.curso,
      desde: primeira ? primeira.turma.semestre : `${usuario.criadoEm.getFullYear()}.${usuario.criadoEm.getMonth() < 6 ? 1 : 2}`,
    },
    frequenciaMinima: FREQUENCIA_MINIMA,
    modalidadesAtivas: ativas,
    historico,
    medalhas: { ...contagem, total: medalhas.length, lista: medalhas },
    estatisticas,
    conquistas,
  }
}

/**
 * RF-15.1 — ranking mensal: 10 pontos por treino com presença; "sequência"
 * é quantas presenças seguidas o atleta tem até a chamada mais recente.
 * Nomes abreviados (LGPD: o ranking é visível a outros alunos).
 */
export async function ranking(mes: string | undefined, usuarioId?: string) {
  const referencia = mes ?? agoraLocal().data.slice(0, 7)
  const [ano, numero] = referencia.split('-').map(Number)
  const inicio = paraData(`${referencia}-01`)
  const fim = paraData(numero === 12 ? `${ano + 1}-01-01` : `${ano}-${String(numero + 1).padStart(2, '0')}-01`)

  const presencas = await prisma.presenca.findMany({
    where: { encontro: { data: { gte: inicio, lt: fim } }, status: { in: ['PRESENTE', 'FALTA'] } },
    include: { usuario: { select: { id: true, nome: true } }, encontro: { include: { turma: { include: { modalidade: true } } } } },
    orderBy: { encontro: { data: 'desc' } },
  })

  const porAtleta = new Map<string, { nome: string; pontos: number; sequencia: number; quebrou: boolean; modalidades: Map<string, number> }>()
  for (const presenca of presencas) {
    const item =
      porAtleta.get(presenca.usuarioId) ??
      { nome: presenca.usuario.nome, pontos: 0, sequencia: 0, quebrou: false, modalidades: new Map<string, number>() }
    if (presenca.status === 'PRESENTE') {
      item.pontos += PONTOS_POR_TREINO
      if (!item.quebrou) item.sequencia++
      const modalidade = presenca.encontro.turma.modalidade.nome
      item.modalidades.set(modalidade, (item.modalidades.get(modalidade) ?? 0) + 1)
    } else {
      item.quebrou = true
    }
    porAtleta.set(presenca.usuarioId, item)
  }

  const ordenado = [...porAtleta.entries()]
    .filter(([, item]) => item.pontos > 0)
    .sort(([, a], [, b]) => b.pontos - a.pontos || b.sequencia - a.sequencia || a.nome.localeCompare(b.nome))
    .map(([id, item], indice) => ({
      pos: indice + 1,
      usuarioId: id,
      nome: nomeCurto(item.nome),
      modalidade: [...item.modalidades.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—',
      pontos: item.pontos,
      sequencia: item.sequencia,
      voce: id === usuarioId,
    }))

  const voce = ordenado.find((item) => item.voce) ?? null
  return {
    mes: referencia,
    pontosPorTreino: PONTOS_POR_TREINO,
    lideres: ordenado.slice(0, 10).map(({ usuarioId: _id, ...resto }) => resto),
    voce: voce ? { pos: voce.pos, pontos: voce.pontos, sequencia: voce.sequencia } : null,
    participantes: ordenado.length,
  }
}
