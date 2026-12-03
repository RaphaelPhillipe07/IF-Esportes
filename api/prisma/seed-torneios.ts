/**
 * Seed de atléticas, equipes e torneios (chamado por prisma/seed.ts).
 * Datas relativas a hoje, para os status (abertas/andamento/encerrado)
 * fazerem sentido sempre que o seed for executado.
 */
import type { FormatoTorneio, GeneroEquipe, PrismaClient } from '../src/generated/prisma/client.js'
import { agoraLocal, paraData, somarDias } from '../src/lib/calendario.js'
import { chaveEliminatoria, chavePontosCorridos } from '../src/modules/torneios/chave.js'

type EquipeSeed = { nome: string; atletica: string; modalidade: string; genero: GeneroEquipe; tecnico: string; atletas: number; comMarina?: boolean }

const ATLETICAS = [
  { nome: 'Atlética Águia', curso: 'Sistemas de Informação' },
  { nome: 'Atlética Overclock', curso: 'Ciência da Computação' },
  { nome: 'Atlética Falcão', curso: 'Engenharia Civil' },
  { nome: 'Atlética Coruja', curso: 'Química' },
  { nome: 'Atlética Tubarão', curso: 'Biologia' },
  { nome: 'Atlética Engenharia', curso: 'Engenharia Elétrica' },
]

const EQUIPES: EquipeSeed[] = [
  { nome: 'Águia Futsal', atletica: 'Atlética Águia', modalidade: 'futsal', genero: 'MASCULINO', tecnico: 'Ricardo Alves', atletas: 12 },
  { nome: 'Overclock FC', atletica: 'Atlética Overclock', modalidade: 'futsal', genero: 'MASCULINO', tecnico: 'Paulo Henrique', atletas: 10 },
  { nome: 'Falcão Futsal', atletica: 'Atlética Falcão', modalidade: 'futsal', genero: 'MASCULINO', tecnico: 'Marcos Lima', atletas: 9 },
  { nome: 'Coruja Futsal', atletica: 'Atlética Coruja', modalidade: 'futsal', genero: 'MASCULINO', tecnico: 'Sérgio Melo', atletas: 9 },
  { nome: 'Tubarão Futsal', atletica: 'Atlética Tubarão', modalidade: 'futsal', genero: 'MASCULINO', tecnico: 'André Costa', atletas: 8 },
  { nome: 'Engenharia FC', atletica: 'Atlética Engenharia', modalidade: 'futsal', genero: 'MASCULINO', tecnico: 'Fábio Rocha', atletas: 9 },
  { nome: 'ADS United', atletica: 'Atlética Overclock', modalidade: 'futsal', genero: 'MISTO', tecnico: 'Larissa Duarte', atletas: 8 },
  { nome: 'Águia Futsal B', atletica: 'Atlética Águia', modalidade: 'futsal', genero: 'MASCULINO', tecnico: 'Ricardo Alves', atletas: 8 },
  { nome: 'Águia Vôlei', atletica: 'Atlética Águia', modalidade: 'voleibol', genero: 'FEMININO', tecnico: 'Ana Beatriz', atletas: 10, comMarina: true },
  { nome: 'Falcão Vôlei', atletica: 'Atlética Falcão', modalidade: 'voleibol', genero: 'FEMININO', tecnico: 'Cláudia Reis', atletas: 8 },
  { nome: 'Coruja Vôlei', atletica: 'Atlética Coruja', modalidade: 'voleibol', genero: 'FEMININO', tecnico: 'Joana Prado', atletas: 8 },
  { nome: 'Overclock Vôlei', atletica: 'Atlética Overclock', modalidade: 'voleibol', genero: 'MISTO', tecnico: 'Letícia Gomes', atletas: 8 },
  { nome: 'Águia Basquete', atletica: 'Atlética Águia', modalidade: 'basquete', genero: 'MASCULINO', tecnico: 'Diego Nunes', atletas: 6 },
]

const POSICOES: Record<string, string[]> = {
  futsal: ['Goleiro', 'Fixo', 'Ala', 'Ala', 'Pivô'],
  voleibol: ['Levantadora', 'Oposta', 'Central', 'Ponteira', 'Líbero'],
  basquete: ['Armador', 'Ala', 'Pivô'],
}

export async function criarTorneios(prisma: PrismaClient) {
  console.info('Criando atléticas, equipes e torneios…')
  const hoje = agoraLocal().data
  const dia = (deslocamento: number) => paraData(somarDias(hoje, deslocamento))
  const quando = (deslocamento: number, hora: string) => new Date(`${somarDias(hoje, deslocamento)}T${hora}:00-03:00`)

  const admin = await prisma.usuario.findUniqueOrThrow({ where: { email: 'carlos.roque@ifal.edu.br' } })
  const thomas = await prisma.usuario.findUniqueOrThrow({ where: { email: 'thomas.pinheiro@aluno.ifal.edu.br' } })
  const marina = await prisma.usuario.findUniqueOrThrow({ where: { email: 'marina.cavalcante@aluno.ifal.edu.br' } })

  const atleticas = new Map<string, string>()
  for (const dados of ATLETICAS) atleticas.set(dados.nome, (await prisma.atletica.create({ data: dados })).id)
  await prisma.usuario.update({ where: { id: thomas.id }, data: { atleticaId: atleticas.get('Atlética Águia') } })

  // Atletas: alunos fictícios, cada um em no máximo uma equipe por modalidade (RN-08).
  const pool = await prisma.usuario.findMany({ where: { email: { startsWith: 'aluno.demo' } }, orderBy: { email: 'asc' }, select: { id: true } })
  const modalidades = new Map((await prisma.modalidade.findMany()).map((modalidade) => [modalidade.slug, modalidade.id]))
  const proximoDoPool = new Map<string, number>()

  const equipes = new Map<string, string>()
  for (const dados of EQUIPES) {
    const modalidadeId = modalidades.get(dados.modalidade)!
    const equipe = await prisma.equipe.create({
      data: { nome: dados.nome, atleticaId: atleticas.get(dados.atletica)!, modalidadeId, genero: dados.genero, tecnico: dados.tecnico },
    })
    equipes.set(dados.nome, equipe.id)
    const posicoes = POSICOES[dados.modalidade] ?? ['Atleta']
    const integrantes: string[] = dados.comMarina ? [marina.id] : []
    let indice = proximoDoPool.get(dados.modalidade) ?? 0
    while (integrantes.length < dados.atletas) integrantes.push(pool[indice++].id)
    proximoDoPool.set(dados.modalidade, indice)
    await prisma.equipeAtleta.createMany({
      data: integrantes.map((usuarioId, posicao) => ({ equipeId: equipe.id, usuarioId, modalidadeId, posicao: posicoes[posicao % posicoes.length] })),
    })
  }

  type TorneioSeed = {
    slug: string
    nome: string
    modalidade: string | null
    formato: FormatoTorneio
    formatoDescricao: string
    local: string
    inicio: number
    fim: number
    inscricoesAte: number
    atletica?: string
    descricao: string
    chavePublicada?: boolean
  }
  const criarTorneio = (dados: TorneioSeed) =>
    prisma.torneio.create({
      data: {
        slug: dados.slug,
        nome: dados.nome,
        modalidadeId: dados.modalidade ? modalidades.get(dados.modalidade)! : null,
        formato: dados.formato,
        formatoDescricao: dados.formatoDescricao,
        descricao: dados.descricao,
        local: dados.local,
        inicio: dia(dados.inicio),
        fim: dia(dados.fim),
        inscricoesAte: dia(dados.inscricoesAte),
        atleticaId: dados.atletica ? atleticas.get(dados.atletica)! : null,
        criadoPorId: dados.atletica ? thomas.id : admin.id,
        regulamentoUrl: 'https://www2.ifal.edu.br/campus/maceio',
        chavePublicada: dados.chavePublicada ?? true,
        inscricoesAbertas: dados.inscricoesAte >= 0,
      },
    })
  const inscrever = (torneioId: string, nomes: string[], status: 'APROVADA' | 'PENDENTE' = 'APROVADA') =>
    prisma.torneioEquipe.createMany({
      data: nomes.map((nome) => ({ torneioId, equipeId: equipes.get(nome)!, status, inscritaPorId: thomas.id, decididaPorId: status === 'APROVADA' ? admin.id : null })),
    })

  /** Cria a chave eliminatória e aplica os resultados na ordem dos jogos (avançando vencedores). */
  async function eliminatoria(torneioId: string, nomes: string[], resultados: ([number, number, 'HOMOLOGADA' | 'EM_ANDAMENTO'] | null)[], datas: Date[], local: string) {
    const ids = nomes.map((nome) => equipes.get(nome)!)
    const { jogos, avancosPorBye } = chaveEliminatoria(ids)
    await prisma.partida.createMany({ data: jogos.map((jogo, i) => ({ ...jogo, torneioId, local, inicio: datas[i] ?? null })) })
    for (const avanco of avancosPorBye) {
      await prisma.partida.update({
        where: { torneioId_rodada_posicao: { torneioId, rodada: avanco.rodada, posicao: avanco.posicao } },
        data: avanco.lado === 'A' ? { equipeAId: avanco.equipeId } : { equipeBId: avanco.equipeId },
      })
    }
    const ordenadas = await prisma.partida.findMany({ where: { torneioId }, orderBy: [{ rodada: 'asc' }, { posicao: 'asc' }] })
    for (const [i, resultado] of resultados.entries()) {
      if (!resultado) continue
      const atual = await prisma.partida.findUniqueOrThrow({ where: { id: ordenadas[i].id } })
      const [placarA, placarB, status] = resultado
      await prisma.partida.update({
        where: { id: atual.id },
        data: { placarA, placarB, status, ...(status === 'HOMOLOGADA' ? { homologadaEm: new Date(), homologadaPorId: admin.id } : {}) },
      })
      if (status !== 'HOMOLOGADA') continue
      const vencedor = placarA > placarB ? atual.equipeAId : atual.equipeBId
      const seguinte = await prisma.partida.findUnique({
        where: { torneioId_rodada_posicao: { torneioId, rodada: atual.rodada + 1, posicao: Math.floor(atual.posicao / 2) } },
      })
      if (seguinte) {
        await prisma.partida.update({ where: { id: seguinte.id }, data: atual.posicao % 2 === 0 ? { equipeAId: vencedor } : { equipeBId: vencedor } })
      }
    }
  }

  // 1. Jogos Internos — em andamento: quartas e 1ª semifinal homologadas, 2ª semifinal ao vivo.
  const jogos = await criarTorneio({
    slug: 'jogos-internos-2026',
    nome: 'Jogos Internos IFAL 2026',
    modalidade: 'futsal',
    formato: 'ELIMINATORIA',
    formatoDescricao: 'Fase de grupos + eliminatórias',
    local: 'Ginásio Poliesportivo',
    inicio: -12,
    fim: 6,
    inscricoesAte: -15,
    descricao:
      'A maior competição interna do campus reúne atléticas e equipes independentes. Os jogos acontecem no contraturno e têm entrada gratuita para a comunidade acadêmica.',
  })
  const internos = ['Águia Futsal', 'Overclock FC', 'Falcão Futsal', 'Coruja Futsal', 'Tubarão Futsal', 'Engenharia FC', 'ADS United', 'Águia Futsal B']
  await inscrever(jogos.id, internos)
  await eliminatoria(
    jogos.id,
    internos,
    [[4, 2, 'HOMOLOGADA'], [1, 3, 'HOMOLOGADA'], [2, 1, 'HOMOLOGADA'], [0, 2, 'HOMOLOGADA'], [3, 1, 'HOMOLOGADA'], [2, 2, 'EM_ANDAMENTO'], null],
    [quando(-12, '19:00'), quando(-12, '20:00'), quando(-11, '19:00'), quando(-11, '20:00'), quando(-5, '19:00'), quando(-5, '20:00'), quando(6, '19:00')],
    'Ginásio Poliesportivo',
  )

  // 2. Copa das Atléticas — organizada pela Águia (Thomas): inscrições abertas, 2 pendentes, sem chave.
  const copa = await criarTorneio({
    slug: 'copa-das-atleticas-2026',
    nome: 'Copa das Atléticas 2026',
    modalidade: 'futsal',
    formato: 'ELIMINATORIA',
    formatoDescricao: 'Eliminatória simples',
    local: 'Ginásio Poliesportivo',
    inicio: 7,
    fim: 14,
    inscricoesAte: 3,
    atletica: 'Atlética Águia',
    chavePublicada: false,
    descricao:
      'Torneio de futsal entre as atléticas do campus, com chave eliminatória e final no ginásio. As inscrições são feitas pelo representante de cada atlética.',
  })
  await inscrever(copa.id, ['Águia Futsal', 'Overclock FC', 'Falcão Futsal'])
  await inscrever(copa.id, ['Coruja Futsal', 'Engenharia FC'], 'PENDENTE')

  // 3. Liga de Futsal — encerrada, pontos corridos, Águia Futsal campeã.
  const liga = await criarTorneio({
    slug: 'liga-futsal-2026-2',
    nome: 'Liga de Futsal 2026.2',
    modalidade: 'futsal',
    formato: 'PONTOS_CORRIDOS',
    formatoDescricao: 'Pontos corridos',
    local: 'Ginásio Poliesportivo',
    inicio: -80,
    fim: -30,
    inscricoesAte: -85,
    descricao: 'Liga interna de futsal disputada em pontos corridos. A competição encerrou com a Águia Futsal campeã invicta.',
  })
  const ligaEquipes = ['Águia Futsal', 'Overclock FC', 'Falcão Futsal', 'Coruja Futsal', 'Tubarão Futsal', 'Engenharia FC']
  await inscrever(liga.id, ligaEquipes)
  const forca = new Map(ligaEquipes.map((nome, i) => [equipes.get(nome)!, ligaEquipes.length - i]))
  await prisma.partida.createMany({
    data: chavePontosCorridos(ligaEquipes.map((nome) => equipes.get(nome)!)).map((jogo, i) => {
      const a = forca.get(jogo.equipeAId!)!
      const b = forca.get(jogo.equipeBId!)!
      return {
        ...jogo,
        torneioId: liga.id,
        local: 'Ginásio Poliesportivo',
        inicio: quando(-80 + i * 3, '19:00'),
        placarA: Math.max(0, Math.round(a / 2)),
        placarB: Math.max(0, Math.round(b / 2) - (a === b ? 0 : 1)),
        status: 'HOMOLOGADA' as const,
        homologadaEm: new Date(),
        homologadaPorId: admin.id,
      }
    }),
  })

  // 4. Copa de Vôlei — encerrada, Águia Vôlei (com a Marina) campeã.
  const volei = await criarTorneio({
    slug: 'copa-volei-2026-1',
    nome: 'Copa de Vôlei 2026.1',
    modalidade: 'voleibol',
    formato: 'ELIMINATORIA',
    formatoDescricao: 'Eliminatória simples',
    local: 'Quadra Coberta',
    inicio: -120,
    fim: -112,
    inscricoesAte: -125,
    descricao: 'Copa feminina e mista de voleibol entre as atléticas, com semifinais e final na quadra coberta.',
  })
  const voleiEquipes = ['Águia Vôlei', 'Falcão Vôlei', 'Coruja Vôlei', 'Overclock Vôlei']
  await inscrever(volei.id, voleiEquipes)
  await eliminatoria(
    volei.id,
    voleiEquipes,
    [[3, 1, 'HOMOLOGADA'], [3, 2, 'HOMOLOGADA'], [3, 0, 'HOMOLOGADA']],
    [quando(-120, '18:00'), quando(-120, '19:30'), quando(-112, '18:00')],
    'Quadra Coberta',
  )

  // 5–7. Individuais.
  const natacao = await criarTorneio({
    slug: 'torneio-natacao-2026',
    nome: 'Torneio de Natação · Etapa Maceió',
    modalidade: 'natacao',
    formato: 'INDIVIDUAL',
    formatoDescricao: 'Provas individuais e revezamento',
    local: 'Piscina do Campus',
    inicio: 10,
    fim: 10,
    inscricoesAte: 5,
    descricao: 'Etapa regional do circuito de natação, com provas de 50 m, 100 m e revezamentos, aberta aos atletas das turmas de natação.',
  })
  const festival = await criarTorneio({
    slug: 'festival-natacao-2026-1',
    nome: 'Festival Aquático 2026.1',
    modalidade: 'natacao',
    formato: 'INDIVIDUAL',
    formatoDescricao: 'Provas individuais',
    local: 'Piscina do Campus',
    inicio: -150,
    fim: -150,
    inscricoesAte: -155,
    descricao: 'Festival de natação do primeiro semestre, com provas de 25 m e 50 m para iniciantes e intermediários.',
  })
  await criarTorneio({
    slug: 'circuito-corrida-2026',
    nome: 'Circuito de Corrida do Campus',
    modalidade: 'atletismo',
    formato: 'INDIVIDUAL',
    formatoDescricao: 'Provas de 3 km, 5 km e 10 km',
    local: 'Pista do Campus',
    inicio: 8,
    fim: 8,
    inscricoesAte: 6,
    descricao: 'Corrida aberta à comunidade acadêmica, com percursos de 3 km, 5 km e 10 km, hidratação e kit para os inscritos.',
  })
  const nadadores = pool.slice(130, 136)
  await prisma.participacaoIndividual.createMany({
    data: [
      { torneioId: festival.id, usuarioId: nadadores[0].id, prova: '50 m livre', colocacao: 1, resultado: '29s84' },
      { torneioId: festival.id, usuarioId: marina.id, prova: '50 m livre', colocacao: 2, resultado: '31s20' },
      { torneioId: festival.id, usuarioId: nadadores[1].id, prova: '50 m livre', colocacao: 3, resultado: '32s05' },
      { torneioId: festival.id, usuarioId: nadadores[2].id, prova: '50 m livre', colocacao: 4, resultado: '33s40' },
      { torneioId: natacao.id, usuarioId: nadadores[3].id, prova: '100 m livre' },
      { torneioId: natacao.id, usuarioId: nadadores[4].id, prova: '50 m costas' },
    ],
  })
}
