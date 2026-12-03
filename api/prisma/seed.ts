/**
 * Seed de demonstração: as mesmas modalidades e turmas do protótipo
 * (src/data/mock.ts), contas de cada perfil e alunos fictícios ocupando as
 * vagas para que os números batam com o front.
 *
 *   npm run db:seed        (apaga e recria os dados — só fora de produção)
 *
 * Contas (senha de todas: Esportes@2026):
 *   marina.cavalcante@aluno.ifal.edu.br  ALUNO     — Voleibol A e Atletismo A ativas
 *   thomas.pinheiro@aluno.ifal.edu.br    ATLETICA  — Atlética Águia: equipes, Copa das Atléticas, homologa inscrições
 *   carlos.roque@ifal.edu.br             ADMIN     — cadastra turmas, papéis, auditoria
 */
import { PrismaPg } from '@prisma/adapter-pg'
import 'dotenv/config'
import { PrismaClient, type CategoriaModalidade, type DiaSemana, type Papel } from '../src/generated/prisma/client.js'
import { agoraLocal, encontrosPassados, paraData, somarDias } from '../src/lib/calendario.js'
import { gerarHashSenha } from '../src/lib/seguranca.js'
import { criarNoticias } from './seed-noticias.js'
import { criarTorneios } from './seed-torneios.js'

if (process.env.NODE_ENV === 'production') {
  console.error('Seed de demonstração não roda em produção.')
  process.exit(1)
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

export const SENHA_DEMO = 'Esportes@2026'
const SEMESTRE = '2026.2'

type TurmaSeed = {
  codigo: string
  nome: string
  dias: DiaSemana[]
  inicio: string
  fim: string
  capacidade: number
  /** Ocupação exibida no protótipo (inclui as inscrições das contas demo). */
  inscritos: number
  /** Alunos fictícios além da capacidade, na fila de espera. */
  fila?: number
}

type ModalidadeSeed = {
  slug: string
  nome: string
  categoria: CategoriaModalidade
  local: string
  instrutor: string
  descricao: string
  turmas: TurmaSeed[]
}

const modalidades: ModalidadeSeed[] = [
  {
    slug: 'natacao',
    nome: 'Natação',
    categoria: 'AQUATICA',
    local: 'Piscina do Campus',
    instrutor: 'Profa. Marina Souza',
    descricao:
      'Turmas de natação para iniciantes e nadadores intermediários, com foco em técnica, resistência e segurança na água. As aulas acontecem na piscina do campus, com acompanhamento de professor e salva-vidas.',
    turmas: [
      { codigo: 'nat-a', nome: 'Turma A', dias: ['TER', 'QUI'], inicio: '07:00', fim: '08:00', capacidade: 20, inscritos: 12 },
      { codigo: 'nat-b', nome: 'Turma B', dias: ['SEG', 'QUA'], inicio: '18:00', fim: '19:00', capacidade: 20, inscritos: 18 },
      { codigo: 'nat-c', nome: 'Turma C', dias: ['SAB'], inicio: '09:00', fim: '10:30', capacidade: 15, inscritos: 7 },
    ],
  },
  {
    slug: 'futsal',
    nome: 'Futsal',
    categoria: 'COLETIVA',
    local: 'Ginásio Poliesportivo',
    instrutor: 'Prof. Ricardo Alves',
    descricao:
      'Treinos coletivos com foco em fundamentos, posicionamento tático e condicionamento. A modalidade abastece as equipes que representam o campus nos Jogos Internos e na Copa das Atléticas.',
    turmas: [
      { codigo: 'fut-a', nome: 'Turma única', dias: ['TER', 'QUI'], inicio: '19:00', fim: '21:00', capacidade: 24, inscritos: 24, fila: 2 },
    ],
  },
  {
    slug: 'voleibol',
    nome: 'Voleibol',
    categoria: 'COLETIVA',
    local: 'Quadra Coberta',
    instrutor: 'Profa. Ana Beatriz',
    descricao:
      'Aulas abertas para quem está começando e para quem já joga. O foco é fundamentos, leitura de jogo e participação nas equipes do campus.',
    turmas: [
      { codigo: 'vol-a', nome: 'Turma A', dias: ['SEG', 'QUA'], inicio: '17:00', fim: '19:00', capacidade: 18, inscritos: 15 },
    ],
  },
  {
    slug: 'basquete',
    nome: 'Basquete',
    categoria: 'COLETIVA',
    local: 'Quadra Coberta',
    instrutor: 'Prof. Diego Nunes',
    descricao:
      'Treinos semanais com estações de fundamentos, transição e jogo reduzido. Indicado para alunos que querem evoluir tecnicamente e disputar os torneios internos.',
    turmas: [
      { codigo: 'bas-a', nome: 'Turma única', dias: ['SEX'], inicio: '18:00', fim: '20:00', capacidade: 15, inscritos: 9 },
    ],
  },
  {
    slug: 'atletismo',
    nome: 'Atletismo',
    categoria: 'INDIVIDUAL',
    local: 'Pista do Campus',
    instrutor: 'Prof. Éder Lima',
    descricao:
      'Treinos orientados de corrida, saltos e condicionamento, com grupos por nível. A modalidade também prepara atletas para o Circuito de Corrida do Campus.',
    turmas: [
      { codigo: 'atl-a', nome: 'Turma A', dias: ['TER', 'QUI'], inicio: '06:30', fim: '07:30', capacidade: 30, inscritos: 18 },
    ],
  },
  {
    slug: 'judo',
    nome: 'Judô',
    categoria: 'COMBATE',
    local: 'Sala de Lutas',
    instrutor: 'Prof. Fábio Menezes',
    descricao:
      'Aulas de judô com progressão por faixas, foco em técnica, equilíbrio e respeito. A turma é aberta a iniciantes e atletas que já competem.',
    turmas: [
      { codigo: 'jud-a', nome: 'Turma única', dias: ['SEG', 'QUA'], inicio: '20:00', fim: '21:30', capacidade: 16, inscritos: 11 },
    ],
  },
  {
    slug: 'xadrez',
    nome: 'Xadrez',
    categoria: 'MENTAL',
    local: 'Sala de Xadrez · Biblioteca',
    instrutor: 'Profa. Helena Prado',
    descricao:
      'Encontros semanais com estudo de aberturas, tática e partidas cronometradas. A turma também organiza o torneio interno de xadrez do campus.',
    turmas: [
      { codigo: 'xad-a', nome: 'Turma única', dias: ['SAB'], inicio: '09:00', fim: '11:00', capacidade: 20, inscritos: 7 },
    ],
  },
  {
    slug: 'handebol',
    nome: 'Handebol',
    categoria: 'COLETIVA',
    local: 'Ginásio Poliesportivo',
    instrutor: 'Profa. Carla Vieira',
    descricao:
      'Treinos com foco em passe, finalização e defesa, além de jogos reduzidos. A equipe representa o campus nos torneios internos e regionais.',
    turmas: [
      { codigo: 'han-a', nome: 'Turma única', dias: ['SEX'], inicio: '19:00', fim: '21:00', capacidade: 18, inscritos: 14 },
    ],
  },
  {
    slug: 'volei-de-praia',
    nome: 'Vôlei de Praia',
    categoria: 'PRAIA',
    local: 'Quadra de Areia',
    instrutor: 'Prof. Bruno Tavares',
    descricao:
      'Treinos em duplas e quartetos na quadra de areia do campus, com foco em controle de bola, deslocamento e resistência. Uma alternativa para quem quer variar o treino de quadra.',
    turmas: [
      { codigo: 'vpr-a', nome: 'Turma única', dias: ['SAB'], inicio: '08:00', fim: '10:00', capacidade: 16, inscritos: 6 },
    ],
  },
]

/** Contas de demonstração e as turmas em que já estão (ATIVA). */
const contas: { nome: string; email: string; matricula: string; papel: Papel; turmas: string[]; curso?: string }[] = [
  { nome: 'Marina Cavalcante', email: 'marina.cavalcante@aluno.ifal.edu.br', matricula: '2023110405', papel: 'ALUNO', turmas: ['vol-a', 'atl-a'], curso: 'Bacharelado em Sistemas de Informação' },
  { nome: 'Thomas Pinheiro', email: 'thomas.pinheiro@aluno.ifal.edu.br', matricula: '2022110188', papel: 'ATLETICA', turmas: [] },
  { nome: 'Carlos Roque', email: 'carlos.roque@ifal.edu.br', matricula: '1987654', papel: 'ADMIN', turmas: [] },
]

/** CPF fictício porém válido (dígitos verificadores corretos) a partir de um número. */
function cpfFicticio(seq: number) {
  const base = String(100_000_000 + seq * 7_919).slice(-9)
  const digito = (parcial: string) => {
    const soma = [...parcial].reduce((total, d, i) => total + Number(d) * (parcial.length + 1 - i), 0)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  const d1 = digito(base)
  return `${base}${d1}${digito(base + d1)}`
}

const NOMES = ['Ana', 'Bruno', 'Camila', 'Davi', 'Eduarda', 'Felipe', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Larissa', 'Mateus', 'Natália', 'Otávio', 'Paula', 'Rafael', 'Sofia', 'Tiago', 'Valentina', 'Yuri']
const SOBRENOMES = ['Albuquerque', 'Barros', 'Cardoso', 'Duarte', 'Ferreira', 'Gomes', 'Lima', 'Melo', 'Nascimento', 'Oliveira', 'Pereira', 'Rocha', 'Santos', 'Teixeira', 'Vasconcelos']

async function main() {
  console.info('Limpando dados…')
  await prisma.logAuditoria.deleteMany()
  await prisma.encomenda.deleteMany()
  await prisma.produto.deleteMany()
  await prisma.material.deleteMany()
  await prisma.reserva.deleteMany()
  await prisma.espaco.deleteMany()
  await prisma.noticia.deleteMany()
  await prisma.participacaoIndividual.deleteMany()
  await prisma.partida.deleteMany()
  await prisma.torneioEquipe.deleteMany()
  await prisma.torneio.deleteMany()
  await prisma.equipeAtleta.deleteMany()
  await prisma.equipe.deleteMany()
  await prisma.presenca.deleteMany()
  await prisma.encontro.deleteMany()
  await prisma.inscricao.deleteMany()
  await prisma.turma.deleteMany()
  await prisma.modalidade.deleteMany()
  await prisma.sessao.deleteMany()
  await prisma.codigoVerificacao.deleteMany()
  await prisma.usuario.deleteMany()
  await prisma.atletica.deleteMany()

  // Um único hash Argon2 para todos (o seed fica rápido; cada senha continua com hash próprio no cadastro real).
  const senhaHash = await gerarHashSenha(SENHA_DEMO)
  const agora = new Date()
  const consentimento = { consentimentoEm: agora, consentimentoVersao: '2026.1', emailVerificadoEm: agora }

  console.info('Criando modalidades e turmas…')
  const turmaPorCodigo = new Map<string, { id: string; seed: TurmaSeed }>()
  for (const { turmas, ...modalidade } of modalidades) {
    const criada = await prisma.modalidade.create({ data: modalidade })
    for (const turma of turmas) {
      const { id } = await prisma.turma.create({
        data: {
          codigo: turma.codigo,
          nome: turma.nome,
          semestre: SEMESTRE,
          local: modalidade.local,
          dias: turma.dias,
          horaInicio: turma.inicio,
          horaFim: turma.fim,
          capacidade: turma.capacidade,
          modalidadeId: criada.id,
        },
      })
      turmaPorCodigo.set(turma.codigo, { id, seed: turma })
    }
  }

  console.info('Criando contas de demonstração…')
  const ocupadasPorContas = new Map<string, number>()
  for (const [i, conta] of contas.entries()) {
    const usuario = await prisma.usuario.create({
      data: { nome: conta.nome, email: conta.email, matricula: conta.matricula, papel: conta.papel, curso: conta.curso, cpf: cpfFicticio(i + 1), senhaHash, ...consentimento },
    })
    for (const codigo of conta.turmas) {
      const turma = turmaPorCodigo.get(codigo)!
      await prisma.inscricao.create({
        data: { usuarioId: usuario.id, turmaId: turma.id, status: 'ATIVA', aceiteRegulamentoEm: agora, homologadaEm: agora },
      })
      ocupadasPorContas.set(codigo, (ocupadasPorContas.get(codigo) ?? 0) + 1)
    }
  }

  console.info('Criando alunos fictícios para ocupar as vagas…')
  // Cada turma recebe alunos próprios: nenhum aluno fictício fica em duas
  // turmas, então os dados respeitam o RN-02 desde o início.
  let seq = 0
  for (const [codigo, { id: turmaId, seed }] of turmaPorCodigo) {
    const ocupar = seed.inscritos - (ocupadasPorContas.get(codigo) ?? 0)
    const total = ocupar + (seed.fila ?? 0)
    for (let i = 0; i < total; i++) {
      seq++
      const nome = `${NOMES[seq % NOMES.length]} ${SOBRENOMES[(seq * 7) % SOBRENOMES.length]}`
      const usuario = await prisma.usuario.create({
        data: {
          nome,
          email: `aluno.demo${String(seq).padStart(3, '0')}@aluno.ifal.edu.br`,
          matricula: `2026${String(seq).padStart(6, '0')}`,
          cpf: cpfFicticio(100 + seq),
          papel: 'ALUNO',
          senhaHash,
          ...consentimento,
        },
      })
      // As 2 últimas vagas ocupadas de cada turma ficam PENDENTES (para demonstrar a homologação).
      const status = i >= ocupar ? 'FILA' : i >= ocupar - 2 ? 'PENDENTE' : 'ATIVA'
      // Datas espalhadas pelo semestre (ativas mais antigas; fila e pendentes recentes).
      const diasAtras = status === 'ATIVA' ? 40 + ((seq * 37) % 70) : (seq * 7) % 20
      const criadoEm = new Date(Date.now() - diasAtras * 86_400_000)
      await prisma.inscricao.create({
        data: {
          usuarioId: usuario.id,
          turmaId,
          status,
          aceiteRegulamentoEm: criadoEm,
          homologadaEm: status === 'ATIVA' ? criadoEm : null,
          criadoEm,
        },
      })
    }
  }

  await criarPresencas(turmaPorCodigo)
  await criarTorneios(prisma)
  await criarNoticias(prisma)
  await criarEspacos()
  await criarLoja()

  const [usuarios, inscricoes] = await Promise.all([prisma.usuario.count(), prisma.inscricao.count()])
  console.info(`Pronto: ${modalidades.length} modalidades, ${turmaPorCodigo.size} turmas, ${usuarios} usuários, ${inscricoes} inscrições.`)
  console.info(`Senha das contas de demonstração: ${SENHA_DEMO}`)
}

/**
 * Chamadas das últimas 6 semanas para os alunos com inscrição ATIVA.
 * O encontro mais recente de cada turma fica SEM chamada, para demonstrar o
 * registro pela coordenação. No Futsal, um aluno já está abaixo de 75% e
 * alertado: marcar falta para ele nessa chamada pendente o desliga (RN-07) e
 * promove o primeiro da fila.
 */
async function criarPresencas(turmaPorCodigo: Map<string, { id: string; seed: TurmaSeed }>) {
  console.info('Criando chamadas e presenças das últimas semanas…')
  const admin = await prisma.usuario.findUniqueOrThrow({ where: { email: 'carlos.roque@ifal.edu.br' } })
  const marina = await prisma.usuario.findUniqueOrThrow({ where: { email: 'marina.cavalcante@aluno.ifal.edu.br' } })
  const hoje = agoraLocal().data
  let semente = 7
  const aleatorio = () => {
    semente = (semente * 9301 + 49297) % 233280
    return semente / 233280
  }

  for (const [codigo, { id: turmaId, seed }] of turmaPorCodigo) {
    const datas = encontrosPassados({ dias: seed.dias, horaInicio: seed.inicio, horaFim: seed.fim }, 42)
      .filter((data) => data < hoje)
      .reverse() // da mais antiga à mais recente
    const registradas = datas.slice(0, -1) // a última fica pendente
    if (!registradas.length) continue

    const ativas = await prisma.inscricao.findMany({ where: { turmaId, status: 'ATIVA' }, orderBy: { numero: 'asc' } })
    const emRisco = codigo === 'fut-a' ? ativas.find((item) => item.usuarioId !== marina.id) : undefined
    // Demais alunos: no máximo 20% de faltas no período (frequência sempre acima de 75%).
    const faltas = new Map<string, number>()

    for (const data of registradas) {
      const encontro = await prisma.encontro.create({
        data: { turmaId, data: paraData(data), horaInicio: seed.inicio, horaFim: seed.fim },
      })
      await prisma.presenca.createMany({
        data: ativas.map((inscricao, posicao) => {
          let status: 'PRESENTE' | 'FALTA' | 'JUSTIFICADA' = aleatorio() < 0.9 ? 'PRESENTE' : 'FALTA'
          if (status === 'FALTA') {
            const total = (faltas.get(inscricao.usuarioId) ?? 0) + 1
            faltas.set(inscricao.usuarioId, total)
            if (total > Math.floor(registradas.length / 5)) status = 'PRESENTE'
          }
          // Aluno em risco no Futsal: falta em mais da metade dos encontros.
          if (inscricao.id === emRisco?.id) status = posicao % 2 === 0 && aleatorio() < 0.4 ? 'PRESENTE' : 'FALTA'
          // Marina: uma falta justificada na terceira semana.
          const justificada = inscricao.usuarioId === marina.id && data === registradas[Math.min(2, registradas.length - 1)]
          if (justificada) status = 'JUSTIFICADA'
          return {
            encontroId: encontro.id,
            usuarioId: inscricao.usuarioId,
            status,
            origem: 'CHAMADA' as const,
            registradaPorId: admin.id,
            justificativa: justificada ? 'Consulta médica (atestado entregue à coordenação).' : null,
          }
        }),
      })
    }

    if (emRisco) {
      // Garante frequência < 75% e o alerta já emitido no último encontro registrado.
      const presencas = await prisma.presenca.findMany({ where: { usuarioId: emRisco.usuarioId, encontro: { turmaId } } })
      const presentes = presencas.filter((item) => item.status === 'PRESENTE').length
      if (presentes / presencas.length >= 0.7) {
        await prisma.presenca.updateMany({
          where: { id: { in: presencas.slice(0, Math.ceil(presencas.length / 2)).map((item) => item.id) } },
          data: { status: 'FALTA' },
        })
      }
      await prisma.inscricao.update({ where: { id: emRisco.id }, data: { alertaFrequenciaEm: paraData(registradas.at(-1)!) } })
    }
  }
}

/** Espaços do protótipo (os nomes batem com turmas.local) e duas reservas futuras. */
async function criarEspacos() {
  console.info('Criando espaços e reservas…')
  const espacos = [
    { nome: 'Ginásio Poliesportivo', tipo: 'Quadra coberta', capacidade: 120 },
    { nome: 'Quadra Coberta', tipo: 'Quadra', capacidade: 60 },
    { nome: 'Piscina do Campus', tipo: 'Piscina', capacidade: 40 },
    { nome: 'Pista do Campus', tipo: 'Pista de atletismo', capacidade: 80 },
    { nome: 'Sala de Lutas', tipo: 'Sala', capacidade: 30 },
    { nome: 'Quadra de Areia', tipo: 'Quadra de areia', capacidade: 40 },
    { nome: 'Sala de Xadrez · Biblioteca', tipo: 'Sala', capacidade: 24 },
  ]
  const thomas = await prisma.usuario.findUniqueOrThrow({ where: { email: 'thomas.pinheiro@aluno.ifal.edu.br' } })
  const admin = await prisma.usuario.findUniqueOrThrow({ where: { email: 'carlos.roque@ifal.edu.br' } })
  const criados = new Map<string, string>()
  for (const espaco of espacos) {
    criados.set(espaco.nome, (await prisma.espaco.create({ data: { ...espaco, responsavel: 'Coordenação de Esportes' } })).id)
  }
  const hoje = agoraLocal().data
  await prisma.reserva.createMany({
    data: [
      { espacoId: criados.get('Quadra Coberta')!, data: paraData(somarDias(hoje, 2)), horaInicio: '20:00', horaFim: '21:30', finalidade: 'Treino extra · Águia Vôlei', solicitanteId: thomas.id },
      { espacoId: criados.get('Ginásio Poliesportivo')!, data: paraData(somarDias(hoje, 3)), horaInicio: '14:00', horaFim: '17:00', finalidade: 'Congresso técnico da Copa das Atléticas', solicitanteId: admin.id },
    ],
  })
}

/** Loja da Atlética Águia: itens do protótipo, encomendas e materiais. */
async function criarLoja() {
  console.info('Criando loja da atlética…')
  const aguia = await prisma.atletica.findUniqueOrThrow({ where: { nome: 'Atlética Águia' } })
  const thomas = await prisma.usuario.findUniqueOrThrow({ where: { email: 'thomas.pinheiro@aluno.ifal.edu.br' } })
  const itens = [
    { nome: 'Camisa de jogo (jogador)', categoria: 'Camisas', precoCentavos: 8990, estoque: 24, estoqueMinimo: 10 },
    { nome: 'Camisa de goleiro', categoria: 'Camisas', precoCentavos: 9990, estoque: 6, estoqueMinimo: 8 },
    { nome: 'Camisa casual', categoria: 'Camisas', precoCentavos: 7990, estoque: 18, estoqueMinimo: 10 },
    { nome: 'Caneca da atlética', categoria: 'Acessórios', precoCentavos: 2990, estoque: 42, estoqueMinimo: 15 },
    { nome: 'Tirante', categoria: 'Acessórios', precoCentavos: 1990, estoque: 35, estoqueMinimo: 10 },
  ]
  const produtos = new Map<string, string>()
  for (const item of itens) produtos.set(item.nome, (await prisma.produto.create({ data: { ...item, atleticaId: aguia.id } })).id)
  const hoje = agoraLocal().data
  await prisma.encomenda.createMany({
    data: [
      { atleticaId: aguia.id, produtoId: produtos.get('Camisa de jogo (jogador)')!, quantidade: 18, personalizacao: 'Nome + número nas costas', prazo: paraData(somarDias(hoje, 21)), status: 'ABERTA', criadaPorId: thomas.id },
      { atleticaId: aguia.id, produtoId: produtos.get('Caneca da atlética')!, quantidade: 12, prazo: paraData(somarDias(hoje, 5)), status: 'FECHADA', criadaPorId: thomas.id },
      { atleticaId: aguia.id, produtoId: produtos.get('Camisa casual')!, quantidade: 9, personalizacao: 'Estampa Águia', prazo: paraData(somarDias(hoje, -7)), status: 'ENTREGUE', criadaPorId: thomas.id },
    ],
  })
  await prisma.material.createMany({
    data: [
      { atleticaId: aguia.id, nome: 'Bolas de futsal', quantidade: 6, responsavel: 'Ricardo Alves' },
      { atleticaId: aguia.id, nome: 'Coletes (jogo)', quantidade: 20, responsavel: 'Thomas Pinheiro', status: 'EMPRESTADO', emprestadoPara: 'Águia Futsal B', emprestadoEm: new Date() },
      { atleticaId: aguia.id, nome: 'Rede de vôlei', quantidade: 1, responsavel: 'Ana Beatriz' },
    ],
  })
}

main()
  .catch((erro) => {
    console.error(erro)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
