/** Seed das notícias e editais do protótipo (chamado por prisma/seed.ts). Datas relativas a hoje. */
import type { CategoriaNoticia, PrismaClient } from '../src/generated/prisma/client.js'

type NoticiaSeed = {
  slug: string
  titulo: string
  categoria: CategoriaNoticia
  resumo: string
  conteudo: string
  diasAtras: number
  autor: 'admin' | 'atletica'
  destaque?: boolean
  anexos?: { titulo: string; url: string }[]
}

const SITE_IFAL = 'https://www2.ifal.edu.br/campus/maceio'

const NOTICIAS: NoticiaSeed[] = [
  {
    slug: 'copa-das-atleticas-inscricoes',
    titulo: 'Inscrições abertas para a Copa das Atléticas 2026',
    categoria: 'EDITAL',
    resumo: 'Representantes das atléticas já podem inscrever suas equipes de futsal. A competição acontece no ginásio em dezembro.',
    conteudo:
      'A Coordenação de Esportes e a Atlética Águia abrem as inscrições para a Copa das Atléticas 2026, torneio de futsal entre as atléticas do campus.\n\nCada equipe deve ter de 8 a 14 atletas com vínculo institucional validado, e cada atleta pode representar apenas uma equipe na modalidade. As inscrições são feitas pelo representante da atlética, na área de gestão do IF Esportes, e passam por aprovação da organização.\n\nA chave será publicada após o encerramento das inscrições.',
    diasAtras: 2,
    autor: 'admin',
    destaque: true,
    anexos: [{ titulo: 'Regulamento da Copa das Atléticas (PDF)', url: SITE_IFAL }],
  },
  {
    slug: 'novos-horarios-piscina',
    titulo: 'Piscina do campus terá novos horários a partir de novembro',
    categoria: 'COMUNICADO',
    resumo: 'A piscina passa a funcionar também às terças e quintas à noite. Confira as regras de acesso e a lotação máxima.',
    conteudo:
      'A partir deste mês, a piscina do campus passa a funcionar também às terças e quintas à noite, ampliando os horários das turmas de natação.\n\nO acesso continua restrito a alunos com inscrição homologada e exige touca, chinelo e ducha antes de entrar na água. A lotação máxima é de 40 pessoas por horário.',
    diasAtras: 6,
    autor: 'admin',
  },
  {
    slug: 'jogos-internos-chaves',
    titulo: 'Jogos Internos: confira as chaves e a tabela atualizada',
    categoria: 'NOTICIA',
    resumo: 'As chaves de futsal já estão disponíveis. Veja os confrontos, os resultados homologados e os horários dos próximos jogos.',
    conteudo:
      'As chaves dos Jogos Internos IFAL 2026 estão publicadas na página do torneio, com os resultados homologados das quartas de final e da primeira semifinal.\n\nA segunda semifinal está em andamento e a final será disputada no Ginásio Poliesportivo. Os resultados são atualizados pela organização logo após cada jogo.',
    diasAtras: 9,
    autor: 'atletica',
  },
  {
    slug: 'medalha-jogos-universitarios',
    titulo: 'Atleta do IFAL conquista medalha nos Jogos Universitários',
    categoria: 'NOTICIA',
    resumo: 'A estudante Marina Cavalcante subiu ao pódio na prova de 50 m livre e garantiu índice para a próxima etapa.',
    conteudo:
      'A estudante Marina Cavalcante, do curso de Sistemas de Informação, conquistou a medalha de prata nos 50 m livre do Festival Aquático e garantiu índice para a próxima etapa do circuito.\n\nMarina treina nas turmas do campus e também é campeã da Copa de Vôlei com a equipe Águia Vôlei.',
    diasAtras: 16,
    autor: 'admin',
  },
  {
    slug: 'edital-selecao-natacao',
    titulo: 'Edital de seleção para a equipe de natação 2026.2',
    categoria: 'EDITAL',
    resumo: 'Estão abertas 8 vagas para a equipe competitiva de natação. As provas de seleção acontecem na piscina do campus.',
    conteudo:
      'A Coordenação de Esportes torna público o edital de seleção para a equipe competitiva de natação do semestre 2026.2, com 8 vagas.\n\nPodem participar alunos com matrícula ativa e atestado médico atualizado. A seleção avalia técnica e tempo nas provas de 50 m e 100 m livre.',
    diasAtras: 22,
    autor: 'admin',
    anexos: [
      { titulo: 'Edital completo (PDF)', url: SITE_IFAL },
      { titulo: 'Ficha de inscrição', url: SITE_IFAL },
    ],
  },
  {
    slug: 'xadrez-turma-iniciantes',
    titulo: 'Xadrez abre turma para iniciantes aos sábados',
    categoria: 'NOTICIA',
    resumo: 'A turma de xadrez tem encontros semanais na biblioteca e vagas para quem nunca jogou.',
    conteudo:
      'A modalidade de xadrez tem turma aos sábados, na sala de xadrez da biblioteca, com vagas para iniciantes.\n\nOs encontros incluem estudo de aberturas, tática e partidas cronometradas. As inscrições são feitas pelo catálogo de modalidades do IF Esportes.',
    diasAtras: 29,
    autor: 'admin',
  },
  {
    slug: 'rascunho-reuniao-representantes',
    titulo: 'Reunião de representantes das atléticas',
    categoria: 'COMUNICADO',
    resumo: 'Rascunho: pauta da próxima reunião com os representantes das atléticas do campus.',
    conteudo: 'Pauta em elaboração: calendário de torneios do próximo semestre, uso dos espaços e prestação de contas da loja.',
    diasAtras: 1,
    autor: 'atletica',
  },
]

export async function criarNoticias(prisma: PrismaClient) {
  console.info('Criando notícias e editais…')
  const admin = await prisma.usuario.findUniqueOrThrow({ where: { email: 'carlos.roque@ifal.edu.br' } })
  const thomas = await prisma.usuario.findUniqueOrThrow({ where: { email: 'thomas.pinheiro@aluno.ifal.edu.br' } })
  for (const noticia of NOTICIAS) {
    const rascunho = noticia.slug.startsWith('rascunho')
    await prisma.noticia.create({
      data: {
        slug: noticia.slug,
        titulo: noticia.titulo,
        categoria: noticia.categoria,
        resumo: noticia.resumo,
        conteudo: noticia.conteudo,
        destaque: Boolean(noticia.destaque),
        autorId: noticia.autor === 'admin' ? admin.id : thomas.id,
        status: rascunho ? 'RASCUNHO' : 'PUBLICADA',
        publicadaEm: rascunho ? null : new Date(Date.now() - noticia.diasAtras * 86_400_000),
        anexos: noticia.anexos ? { create: noticia.anexos } : undefined,
      },
    })
  }
}
