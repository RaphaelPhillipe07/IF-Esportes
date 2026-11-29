export type SportKey =
  | 'natacao'
  | 'futsal'
  | 'volei'
  | 'basquete'
  | 'atletismo'
  | 'judo'
  | 'xadrez'
  | 'handebol'
  | 'praia'

/**
 * Só no modo integrado: `encerrada` (a coordenação fechou as inscrições) e
 * `breve` (modalidade nova, ainda sem turmas).
 */
export type ModalidadeStatus = 'aberta' | 'ultimas' | 'lotada' | 'encerrada' | 'breve'

export type Turma = {
  id: string
  nome: string
  dias: string
  horario: string
  local: string
  vagas: number
  inscritos: number
  status: ModalidadeStatus
  /** UUID da turma na API (só no modo integrado — ver src/data/catalogo.ts). */
  apiId?: string
  /** Alunos na fila de espera (só no modo integrado). */
  fila?: number
  /** Dias da semana e início/fim "HH:MM" (só no modo integrado). */
  agenda?: { dias: ('DOM' | 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB')[]; horaInicio: string; horaFim: string }
}

export type Modalidade = {
  slug: string
  nome: string
  categoria: 'Coletiva' | 'Individual' | 'Aquática' | 'Combate' | 'Mental' | 'Praia'
  descricao: string
  resumo: string
  local: string
  dias: string[]
  horarios: string[]
  instrutor: string
  vagas: number
  inscritos: number
  nivel: string
  status: ModalidadeStatus
  /** Chave "Inscrições abertas" da coordenação (só no modo integrado). */
  inscricoesAbertas?: boolean
  prerequisitos: string[]
  equipamentos: string[]
  imagem: string
  sport: SportKey
  turmas: Turma[]
}

export type TorneioStatus = 'abertas' | 'andamento' | 'encerrado'

export type Torneio = {
  slug: string
  nome: string
  modalidade: string
  periodo: string
  inicio: string
  fim: string
  local: string
  status: TorneioStatus
  equipes: number
  jogos: number
  atletas: number
  inscricoesAte: string
  organizador: string
  formato: string
  descricao: string
  imagem: string
  sport: SportKey
}

export type Noticia = {
  slug: string
  titulo: string
  categoria: 'Notícia' | 'Edital' | 'Comunicado'
  resumo: string
  data: string
  autor: string
  leitura: string
  imagem: string
  destaque?: boolean
}

export type InscricaoStatus = 'pendente' | 'ativa' | 'fila' | 'concluida' | 'cancelada'

export type Inscricao = {
  id: string
  modalidade: string
  turma: string
  horario: string
  local: string
  status: InscricaoStatus
  frequencia: number
  posicao?: number
  sport: SportKey
}

export type Equipe = {
  id: string
  nome: string
  modalidade: string
  genero: string
  atletas: number
  tecnico: string
  status: string
  sport: SportKey
}

export type AtletaEquipe = {
  nome: string
  matricula: string
  posicao: string
  frequencia: number
  status: 'Ativo' | 'Atenção'
}

export type LogAuditoria = {
  id: string
  data: string
  usuario: string
  perfil: string
  acao: string
  entidade: string
  ip: string
  status: 'Sucesso' | 'Alerta'
}

export type BracketMatch = {
  id: string
  timeA: string
  timeB: string
  placarA?: number
  placarB?: number
  status: 'homologado' | 'em-andamento' | 'agendado'
  horario?: string
}

export type BracketRound = {
  nome: string
  partidas: BracketMatch[]
}

export type PresencaStatus = 'presente' | 'falta' | 'justificada'

export type Presenca = {
  id: string
  modalidade: string
  data: string
  status: PresencaStatus
  registradoPor: string
}

export type RankingAtividade = {
  pos: number
  nome: string
  modalidade: string
  pontos: number
  sequencia: number
  voce?: boolean
}

export type EspacoStatus = 'livre' | 'ocupado' | 'reservado'

export type Espaco = {
  id: string
  nome: string
  tipo: string
  capacidade: number
  responsavel: string
  status: EspacoStatus
  horarios: string
  conflitoAula?: boolean
}

export type ProdutoAtletica = {
  id: string
  nome: string
  preco: string
  estoque: number
  minimo: number
  categoria: string
}

export type Encomenda = {
  id: string
  item: string
  quantidade: number
  personalizacao?: string
  prazo: string
  status: 'Aberta' | 'Fechada' | 'Entregue'
}
