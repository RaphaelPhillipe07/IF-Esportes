/**
 * Cliente HTTP da API (api/).
 *
 * Modo integrado × modo protótipo: com `VITE_API_URL` definido (ver
 * `.env.example`) as telas de autenticação, catálogo e inscrições usam a API
 * real. Sem ele — caso do GitHub Pages — o app segue 100% com os dados de
 * `src/data/mock.ts`.
 *
 * Tokens:
 * - o JWT de acesso fica só em memória (variável deste módulo). Não usamos
 *   localStorage/sessionStorage porque qualquer script injetado (XSS) leria;
 * - o refresh token fica num cookie httpOnly que o JavaScript não enxerga; o
 *   navegador o envia sozinho para /api/auth/refresh.
 * Ao receber 401, o cliente tenta renovar a sessão uma vez e repete a chamada.
 */
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export const apiHabilitada = BASE_URL !== ''

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensagem: string,
    public readonly campos: Record<string, string[] | undefined> = {},
  ) {
    super(mensagem)
    this.name = 'ApiError'
  }

  /** Primeira mensagem de erro de um campo do formulário. */
  campo(nome: string) {
    return this.campos[nome]?.[0]
  }
}

let accessToken: string | null = null
let renovacaoEmAndamento: Promise<string | null> | null = null

export function definirAccessToken(token: string | null) {
  accessToken = token
}

/** Renova a sessão pelo cookie de refresh. Chamadas simultâneas compartilham a mesma renovação. */
export function renovarSessao() {
  renovacaoEmAndamento ??= fetch(`${BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (resposta) => {
      if (!resposta.ok) return null
      const corpo = (await resposta.json()) as { accessToken: string; usuario: UsuarioApi }
      accessToken = corpo.accessToken
      ouvinteSessao?.(corpo.usuario)
      return corpo.accessToken
    })
    .catch(() => null)
    .finally(() => {
      renovacaoEmAndamento = null
    })
  return renovacaoEmAndamento
}

/** O AuthProvider escuta renovações/expirações para atualizar o usuário na tela. */
let ouvinteSessao: ((usuario: UsuarioApi | null) => void) | null = null
export function aoMudarSessao(ouvinte: typeof ouvinteSessao) {
  ouvinteSessao = ouvinte
}

type Opcoes = { metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; corpo?: unknown; autenticada?: boolean }

export async function requisicao<T>(caminho: string, { metodo = 'GET', corpo, autenticada = true }: Opcoes = {}): Promise<T> {
  const executar = () =>
    fetch(`${BASE_URL}${caminho}`, {
      method: metodo,
      credentials: 'include',
      headers: {
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(autenticada && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    })

  let resposta: Response
  try {
    resposta = await executar()
    if (resposta.status === 401 && autenticada && (await renovarSessao())) {
      resposta = await executar()
    }
  } catch {
    throw new ApiError(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor. Verifique se a API está rodando.')
  }

  if (resposta.status === 401 && autenticada) {
    accessToken = null
    ouvinteSessao?.(null)
  }
  if (resposta.status === 204) return undefined as T

  const dados = await resposta.json().catch(() => ({}))
  if (!resposta.ok) {
    const erro = dados?.erro ?? {}
    throw new ApiError(resposta.status, erro.codigo ?? 'ERRO', erro.mensagem ?? 'Erro inesperado.', erro.campos)
  }
  return dados as T
}

// ── Tipos das respostas ──────────────────────────────────────────────────

export type Papel = 'ALUNO' | 'ATLETICA' | 'ADMIN'
export type DiaSemana = 'DOM' | 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB'
export type StatusInscricaoApi = 'PENDENTE' | 'ATIVA' | 'FILA' | 'CONCLUIDA' | 'CANCELADA'

export type UsuarioApi = { id: string; nome: string; email: string; matricula: string; papel: Papel }
export type SessaoApi = { accessToken: string; usuario: UsuarioApi }

export type TurmaApi = {
  id: string
  codigo: string
  nome: string
  semestre: string
  local: string
  dias: DiaSemana[]
  diasTexto: string
  horaInicio: string
  horaFim: string
  horarioTexto: string
  capacidade: number
  ocupadas: number
  fila: number
  vagasRestantes: number
  situacao: SituacaoApi
}

export type SituacaoApi = 'aberta' | 'ultimas' | 'lotada' | 'encerrada' | 'breve'
export type CategoriaModalidadeApi = 'COLETIVA' | 'INDIVIDUAL' | 'AQUATICA' | 'COMBATE' | 'MENTAL' | 'PRAIA'

export type ModalidadeApi = {
  id: string
  slug: string
  nome: string
  categoria: CategoriaModalidadeApi
  descricao: string
  local: string
  instrutor: string
  inscricoesAbertas: boolean
  capacidade: number
  ocupadas: number
  situacao: SituacaoApi
  turmas: TurmaApi[]
}

export type FrequenciaApi = {
  presentes: number
  faltas: number
  justificadas: number
  registros: number
  percentual: number | null
  abaixoDoMinimo: boolean
}

export type StatusPresencaApi = 'PRESENTE' | 'FALTA' | 'JUSTIFICADA'

export type RegistroPresencaApi = {
  id: string
  data: string
  horaInicio: string
  status: StatusPresencaApi
  origem: 'CHECKIN' | 'CHAMADA'
  justificativa: string | null
  anexoUrl: string | null
  registradaPor: string | null
}

export type TurmaPresencaApi = {
  inscricaoId: string
  turmaId: string
  modalidade: { slug: string; nome: string; instrutor: string }
  turma: { nome: string; local: string; diasTexto: string; horarioTexto: string; dias: DiaSemana[]; horaInicio: string; horaFim: string }
  frequencia: FrequenciaApi
  alertaFrequencia: boolean
  checkin: { janela: 'aguardando' | 'aberta' | 'encerrada' | 'sem-aula-hoje'; feito: boolean; statusHoje: StatusPresencaApi | null }
  registros: RegistroPresencaApi[]
}

export type ChamadaApi = {
  turma: { id: string; nome: string; modalidade: string; diasTexto: string; horarioTexto: string }
  data: string
  registrada: boolean
  alunos: {
    usuarioId: string
    nome: string
    matricula: string
    status: StatusPresencaApi | null
    origem: 'CHECKIN' | 'CHAMADA' | null
    justificativa: string | null
    frequencia: FrequenciaApi
    alertaFrequencia: boolean
  }[]
}

export type InscricaoApi = {
  id: string
  protocolo: string
  status: StatusInscricaoApi
  posicaoFila: number | null
  prazoConfirmacao: string | null
  motivoCancelamento: string | null
  frequencia: FrequenciaApi
  alertaFrequencia: boolean
  criadoEm: string
  modalidade: { slug: string; nome: string }
  turma: TurmaApi
  aluno?: { nome: string; matricula: string }
}

// ── Endpoints ────────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, senha: string) =>
    requisicao<SessaoApi>('/auth/login', { metodo: 'POST', corpo: { email, senha }, autenticada: false }),
  cadastrar: (dados: { nome: string; cpf: string; matricula: string; email: string; curso?: string; senha: string; aceiteLgpd: boolean }) =>
    requisicao<{ usuario: UsuarioApi; mensagem: string }>('/auth/cadastro', { metodo: 'POST', corpo: dados, autenticada: false }),
  verificarEmail: (email: string, codigo: string) =>
    requisicao<SessaoApi>('/auth/verificar-email', { metodo: 'POST', corpo: { email, codigo }, autenticada: false }),
  reenviarCodigo: (email: string) =>
    requisicao<{ mensagem: string }>('/auth/reenviar-codigo', { metodo: 'POST', corpo: { email }, autenticada: false }),
  logout: () => requisicao<void>('/auth/logout', { metodo: 'POST', autenticada: false }),
  esqueciSenha: (email: string) =>
    requisicao<{ mensagem: string }>('/auth/esqueci-senha', { metodo: 'POST', corpo: { email }, autenticada: false }),
  redefinirSenha: (email: string, codigo: string, novaSenha: string) =>
    requisicao<void>('/auth/redefinir-senha', { metodo: 'POST', corpo: { email, codigo, novaSenha }, autenticada: false }),
}

export const catalogoApi = {
  listar: () => requisicao<{ modalidades: ModalidadeApi[] }>('/modalidades', { autenticada: false }),
  criarTurma: (
    slug: string,
    dados: { nome: string; local: string; dias: DiaSemana[]; horaInicio: string; horaFim: string; capacidade: number },
  ) => requisicao<{ turma: TurmaApi }>(`/modalidades/${slug}/turmas`, { metodo: 'POST', corpo: dados }),
  criarModalidade: (dados: { nome: string; categoria: CategoriaModalidadeApi; descricao: string; local: string; instrutor: string }) =>
    requisicao<{ modalidade: ModalidadeApi }>('/modalidades', { metodo: 'POST', corpo: dados }),
  atualizarModalidade: (slug: string, dados: { inscricoesAbertas?: boolean; ativa?: boolean }) =>
    requisicao<{ modalidade: { slug: string; nome: string; inscricoesAbertas: boolean; ativa: boolean } }>(`/modalidades/${slug}`, {
      metodo: 'PATCH',
      corpo: dados,
    }),
  atualizarTurma: (
    id: string,
    dados: Partial<{ nome: string; local: string; dias: DiaSemana[]; horaInicio: string; horaFim: string; capacidade: number; ativa: boolean }>,
  ) => requisicao<{ turma: TurmaApi }>(`/turmas/${id}`, { metodo: 'PATCH', corpo: dados }),
}

export const inscricoesApi = {
  solicitar: (turmaId: string) =>
    requisicao<{ inscricao: InscricaoApi }>('/inscricoes', { metodo: 'POST', corpo: { turmaId, aceiteRegulamento: true } }),
  minhas: () => requisicao<{ inscricoes: InscricaoApi[] }>('/inscricoes/minhas'),
  cancelar: (id: string, motivo?: string) =>
    requisicao<{ inscricao: InscricaoApi }>(`/inscricoes/${id}/cancelar`, { metodo: 'POST', corpo: { motivo } }),
  confirmar: (id: string) => requisicao<{ inscricao: InscricaoApi }>(`/inscricoes/${id}/confirmar`, { metodo: 'POST' }),
  pendentes: () => requisicao<{ inscricoes: InscricaoApi[] }>('/inscricoes?status=PENDENTE'),
  homologar: (id: string) => requisicao<{ inscricao: InscricaoApi }>(`/inscricoes/${id}/homologar`, { metodo: 'POST' }),
}

export const presencasApi = {
  minhas: () =>
    requisicao<{ frequenciaMinima: number; minimoDeRegistros: number; media: number | null; turmas: TurmaPresencaApi[] }>(
      '/presencas/minhas',
    ),
  checkin: (turmaId: string) => requisicao<{ presenca: { id: string } }>('/presencas/checkin', { metodo: 'POST', corpo: { turmaId } }),
  justificar: (id: string, justificativa: string, anexoUrl?: string) =>
    requisicao<{ presenca: { id: string } }>(`/presencas/${id}/justificar`, { metodo: 'POST', corpo: { justificativa, anexoUrl } }),
  chamada: (turmaId: string, data: string) => requisicao<{ chamada: ChamadaApi }>(`/turmas/${turmaId}/chamada?data=${data}`),
  registrarChamada: (turmaId: string, data: string, registros: { usuarioId: string; status: 'PRESENTE' | 'FALTA' }[]) =>
    requisicao<{
      resultado: { presentes: number; faltas: number; alertas: string[]; desligados: string[]; promovidosDaFila: number }
    }>(`/turmas/${turmaId}/chamada`, { metodo: 'PUT', corpo: { data, registros } }),
}

// ── Torneios e equipes ──────────────────────────────────────────────────

export type FormatoTorneioApi = 'ELIMINATORIA' | 'PONTOS_CORRIDOS' | 'INDIVIDUAL'

export type TorneioApi = {
  id: string
  slug: string
  nome: string
  modalidade: { slug: string; nome: string } | null
  descricao: string
  local: string
  inicio: string
  fim: string
  inscricoesAte: string
  formato: FormatoTorneioApi
  formatoDescricao: string | null
  regulamentoUrl: string | null
  organizador: string
  atleticaId: string | null
  status: 'abertas' | 'andamento' | 'encerrado'
  inscricoesAbertas: boolean
  chavePublicada: boolean
  equipes: number
  jogos: number
  atletas: number
}

export type PartidaApi = {
  id: string
  rodada: number
  posicao: number
  fase: string
  equipeA: { id: string; nome: string } | null
  equipeB: { id: string; nome: string } | null
  inicio: string | null
  local: string | null
  placarA: number | null
  placarB: number | null
  status: 'AGENDADA' | 'EM_ANDAMENTO' | 'HOMOLOGADA'
}

export type TorneioDetalheApi = TorneioApi & {
  podeGerir: boolean
  inscricoesEquipes: {
    id: string
    status: 'PENDENTE' | 'APROVADA' | 'RECUSADA'
    criadoEm: string
    equipe: { id: string; nome: string; atletica: string; modalidade: string; genero: string; atletas: number }
  }[]
  partidas: PartidaApi[]
  classificacao: { pos: number; equipe: string; j: number; v: number; e: number; d: number; gp: number; gc: number; sg: number; pts: number }[]
  participantes: { id: string; usuarioId: string; nome: string; prova: string | null; colocacao: number | null; resultado: string | null }[]
}

export type EquipeApi = {
  id: string
  nome: string
  atletica: { id: string; nome: string }
  modalidade: { id: string; slug: string; nome: string }
  genero: 'MASCULINO' | 'FEMININO' | 'MISTO'
  tecnico: string
  atletas: { usuarioId: string; nome: string; matricula: string; posicao: string | null; frequencia: number | null; situacao: 'Ativo' | 'Atenção' }[]
  elenco: { minimo: number; maximo: number; atual: number; aptaParaTorneio: boolean }
  torneios: { slug: string; nome: string; status: 'PENDENTE' | 'APROVADA' | 'RECUSADA'; situacaoTorneio: 'abertas' | 'andamento' | 'encerrado' }[]
}

export type DadosNovoTorneio = {
  nome: string
  modalidadeSlug: string | null
  descricao: string
  local: string
  inicio: string
  fim: string
  inscricoesAte: string
  formato: FormatoTorneioApi
  formatoDescricao?: string
  regulamentoUrl?: string
}

export const torneiosApi = {
  listar: () => requisicao<{ torneios: TorneioApi[] }>('/torneios', { autenticada: false }),
  detalhar: (slug: string) => requisicao<{ torneio: TorneioDetalheApi }>(`/torneios/${slug}`),
  criar: (dados: DadosNovoTorneio) => requisicao<{ torneio: TorneioDetalheApi }>('/torneios', { metodo: 'POST', corpo: dados }),
  atualizar: (slug: string, dados: Partial<DadosNovoTorneio> & { inscricoesAbertas?: boolean; chavePublicada?: boolean }) =>
    requisicao<{ torneio: TorneioDetalheApi }>(`/torneios/${slug}`, { metodo: 'PATCH', corpo: dados }),
  inscreverEquipe: (slug: string, equipeId: string) =>
    requisicao<{ inscricao: { id: string } }>(`/torneios/${slug}/equipes`, { metodo: 'POST', corpo: { equipeId } }),
  decidir: (slug: string, inscricaoId: string, aprovar: boolean) =>
    requisicao<{ inscricao: { id: string } }>(`/torneios/${slug}/equipes/${inscricaoId}/decidir`, { metodo: 'POST', corpo: { aprovar } }),
  gerarChave: (slug: string) => requisicao<{ torneio: TorneioDetalheApi }>(`/torneios/${slug}/chave`, { metodo: 'POST' }),
  resultado: (
    partidaId: string,
    dados: { placarA: number; placarB: number; status: 'EM_ANDAMENTO' | 'HOMOLOGADA'; justificativa?: string },
  ) => requisicao<{ torneio: TorneioDetalheApi }>(`/partidas/${partidaId}`, { metodo: 'PATCH', corpo: dados }),
  participar: (slug: string, prova?: string) =>
    requisicao<{ participacao: { id: string } }>(`/torneios/${slug}/participar`, { metodo: 'POST', corpo: { prova } }),
  colocacao: (slug: string, participacaoId: string, colocacao: number | null, resultado?: string) =>
    requisicao<{ torneio: TorneioDetalheApi }>(`/torneios/${slug}/participantes/${participacaoId}`, {
      metodo: 'PATCH',
      corpo: { colocacao, resultado },
    }),
}

export const equipesApi = {
  listar: () => requisicao<{ equipes: EquipeApi[] }>('/equipes'),
  criar: (dados: { nome: string; modalidadeSlug: string; genero: EquipeApi['genero']; tecnico: string }) =>
    requisicao<{ equipe: { id: string } }>('/equipes', { metodo: 'POST', corpo: dados }),
  adicionarAtleta: (equipeId: string, matricula: string, posicao?: string) =>
    requisicao<{ atleta: { nome: string } }>(`/equipes/${equipeId}/atletas`, { metodo: 'POST', corpo: { matricula, posicao } }),
  removerAtleta: (equipeId: string, usuarioId: string) =>
    requisicao<void>(`/equipes/${equipeId}/atletas/${usuarioId}`, { metodo: 'DELETE' }),
}

// ── Passaporte e ranking ────────────────────────────────────────────────

export type MedalhaApi = 'ouro' | 'prata' | 'bronze'

export type PassaporteApi = {
  atleta: { nome: string; matricula: string; email: string; curso: string | null; desde: string }
  frequenciaMinima: number
  modalidadesAtivas: { modalidade: { slug: string; nome: string }; turma: string; frequencia: FrequenciaApi; alertaFrequencia: boolean }[]
  historico: { slug: string; nome: string; modalidade: string; data: string; participacao: string; resultado: string; medalha: MedalhaApi | null }[]
  medalhas: { ouro: number; prata: number; bronze: number; total: number; lista: PassaporteApi['historico'] }
  estatisticas: { treinos: number; torneios: number; provas: number; podios: number; participacaoPorModalidade: { modalidade: string; treinos: number }[] }
  conquistas: { id: string; titulo: string; descricao: string; conquistada: boolean }[]
}

export type RankingApi = {
  mes: string
  pontosPorTreino: number
  lideres: { pos: number; nome: string; modalidade: string; pontos: number; sequencia: number; voce: boolean }[]
  voce: { pos: number; pontos: number; sequencia: number } | null
  participantes: number
}

export const passaporteApi = {
  obter: () => requisicao<{ passaporte: PassaporteApi }>('/passaporte'),
  ranking: (mes?: string) => requisicao<{ ranking: RankingApi }>(`/ranking${mes ? `?mes=${mes}` : ''}`),
}

// ── Notícias e editais ──────────────────────────────────────────────────

export type NoticiaApi = {
  id: string
  slug: string
  titulo: string
  categoria: 'NOTICIA' | 'EDITAL' | 'COMUNICADO'
  resumo: string
  conteudo: string
  status: 'RASCUNHO' | 'PUBLICADA'
  destaque: boolean
  imagemUrl: string | null
  autor: string
  autorId: string
  publicadaEm: string | null
  atualizadoEm: string
  leitura: string
  anexos: { id: string; titulo: string; url: string }[]
}

export type DadosNoticia = {
  titulo?: string
  categoria?: NoticiaApi['categoria']
  resumo?: string
  conteudo?: string
  imagemUrl?: string | null
  anexos?: { titulo: string; url: string }[]
  publicar?: boolean
  destaque?: boolean
}

export const noticiasApi = {
  listar: () => requisicao<{ noticias: NoticiaApi[] }>('/noticias', { autenticada: false }),
  detalhar: (slug: string) => requisicao<{ noticia: NoticiaApi }>(`/noticias/${slug}`),
  gestao: () => requisicao<{ noticias: NoticiaApi[] }>('/noticias/gestao'),
  criar: (dados: DadosNoticia) => requisicao<{ noticia: NoticiaApi }>('/noticias', { metodo: 'POST', corpo: dados }),
  atualizar: (slug: string, dados: DadosNoticia) => requisicao<{ noticia: NoticiaApi }>(`/noticias/${slug}`, { metodo: 'PATCH', corpo: dados }),
}

// ── Relatórios e administração ──────────────────────────────────────────

export type PainelRelatoriosApi = {
  semestre: string
  indicadores: {
    inscricoes: number
    ocupacaoMedia: number
    turmasAtivas: number
    turmasLotadas: number
    fila: number
    atleticasAtivas: number
    pendencias: { inscricoes: number; equipes: number }
    alertasFrequencia: number
  }
  inscritosPorModalidade: { label: string; value: number }[]
  evolucao: { label: string; value: number }[]
  ocupacaoPorHorario: { label: string; value: number }[]
  mapaOcupacao: { colunas: string[]; linhas: { dia: string; valores: number[] }[] }
  ocupacaoPorEspaco: { local: string; turmas: number; percentual: number }[]
  resumo: {
    modalidadeMaisProcurada: { label: string; value: number } | null
    maiorOcupacao: { label: string; value: number } | null
    turmasComFila: string[]
  }
  inscricoesRecentes: { id: string; atleta: string; modalidade: string; turma: string; criadoEm: string }[]
}

export type LinhaFilaApi = { modalidade: string; turma: string; posicao: number; aluno: string; matricula: string; esperaDias: number; desde: string }
export type LogAuditoriaApi = {
  id: string
  criadoEm: string
  acao: string
  entidade: string
  entidadeId: string | null
  detalhes: unknown
  ip: string | null
  usuario: { nome: string; papel: Papel } | null
}
export type UsuarioAdminApi = UsuarioApi & { atleticaId: string | null; emailVerificado: boolean }
export type AtleticaApi = { id: string; nome: string; curso: string | null; ativa: boolean; representantes: { id: string; nome: string }[]; equipes: number; atletas: number }

/** Baixa um arquivo de rota autenticada (o link direto não levaria o token). */
export async function baixarArquivo(caminho: string, nomePadrao: string) {
  const executar = () =>
    fetch(`${BASE_URL}${caminho}`, { credentials: 'include', headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} })
  let resposta = await executar()
  if (resposta.status === 401 && (await renovarSessao())) resposta = await executar()
  if (!resposta.ok) {
    const dados = await resposta.json().catch(() => ({}))
    throw new ApiError(resposta.status, dados?.erro?.codigo ?? 'ERRO', dados?.erro?.mensagem ?? 'Não foi possível exportar.')
  }
  const nome = resposta.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? nomePadrao
  const url = URL.createObjectURL(await resposta.blob())
  const link = Object.assign(document.createElement('a'), { href: url, download: nome })
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const relatoriosApi = {
  painel: (semestre?: string) => requisicao<{ painel: PainelRelatoriosApi }>(`/relatorios/painel${semestre ? `?semestre=${semestre}` : ''}`),
  fila: () => requisicao<{ fila: LinhaFilaApi[] }>('/relatorios/fila'),
  exportar: (tipo: 'inscritos' | 'fila' | 'ocupacao' | 'auditoria', parametros = '') =>
    baixarArquivo(`/relatorios/exportar/${tipo}${parametros ? `?${parametros}` : ''}`, `if-esportes-${tipo}.csv`),
}

export const adminApi = {
  usuarios: (busca?: string) => requisicao<{ usuarios: UsuarioAdminApi[] }>(`/admin/usuarios${busca ? `?busca=${encodeURIComponent(busca)}` : ''}`),
  alterarPapel: (id: string, papel: Papel, atleticaId?: string) =>
    requisicao<{ usuario: UsuarioApi }>(`/admin/usuarios/${id}/papel`, { metodo: 'PATCH', corpo: { papel, atleticaId } }),
  atleticas: () => requisicao<{ atleticas: AtleticaApi[] }>('/admin/atleticas'),
  criarAtletica: (nome: string, curso?: string) => requisicao<{ atletica: AtleticaApi }>('/admin/atleticas', { metodo: 'POST', corpo: { nome, curso } }),
  auditoria: (limite = 50) => requisicao<{ logs: LogAuditoriaApi[] }>(`/admin/auditoria?limite=${limite}`),
  saude: () => requisicao<{ status: string; banco: string }>('/saude', { autenticada: false }),
}

// ── Espaços e reservas ──────────────────────────────────────────────────

export type EspacoApi = {
  id: string
  nome: string
  tipo: string
  capacidade: number
  responsavel: string
  status: 'livre' | 'ocupado' | 'reservado'
  agora: string | null
  hoje: string[]
}

export type AgendaEspacoApi = {
  espaco: { id: string; nome: string }
  semana: string
  dias: {
    data: string
    dia: DiaSemana
    itens: { tipo: 'aula' | 'reserva'; id: string; titulo: string; inicio: string; fim: string; responsavel: string }[]
  }[]
}

export const espacosApi = {
  listar: () => requisicao<{ espacos: EspacoApi[] }>('/espacos'),
  criar: (dados: { nome: string; tipo: string; capacidade: number; responsavel: string }) =>
    requisicao<{ espaco: { id: string } }>('/espacos', { metodo: 'POST', corpo: dados }),
  agenda: (id: string, semana?: string) => requisicao<{ agenda: AgendaEspacoApi }>(`/espacos/${id}/agenda${semana ? `?semana=${semana}` : ''}`),
  reservar: (id: string, dados: { data: string; horaInicio: string; horaFim: string; finalidade: string }) =>
    requisicao<{ reserva: { id: string } }>(`/espacos/${id}/reservas`, { metodo: 'POST', corpo: dados }),
  cancelarReserva: (id: string) => requisicao<void>(`/espacos/reservas/${id}/cancelar`, { metodo: 'POST' }),
}

// ── Loja da atlética ────────────────────────────────────────────────────

export type LojaApi = {
  produtos: { id: string; nome: string; categoria: string; precoCentavos: number; estoque: number; estoqueMinimo: number; estoqueBaixo: boolean }[]
  encomendas: { id: string; produtoId: string; item: string; quantidade: number; personalizacao: string | null; prazo: string; status: 'ABERTA' | 'FECHADA' | 'ENTREGUE' }[]
  materiais: { id: string; nome: string; quantidade: number; responsavel: string; status: 'DISPONIVEL' | 'EMPRESTADO'; emprestadoPara: string | null; emprestadoEm: string | null }[]
}

export const lojaApi = {
  painel: () => requisicao<{ loja: LojaApi }>('/loja'),
  criarProduto: (dados: { nome: string; categoria: string; precoCentavos: number; estoque: number; estoqueMinimo: number }) =>
    requisicao<{ produto: { id: string } }>('/loja/produtos', { metodo: 'POST', corpo: dados }),
  atualizarProduto: (id: string, dados: { precoCentavos?: number; estoqueMinimo?: number; movimento?: number }) =>
    requisicao<{ produto: { id: string } }>(`/loja/produtos/${id}`, { metodo: 'PATCH', corpo: dados }),
  criarEncomenda: (dados: { produtoId: string; quantidade: number; personalizacao?: string; prazo: string }) =>
    requisicao<{ encomenda: { id: string } }>('/loja/encomendas', { metodo: 'POST', corpo: dados }),
  avancarEncomenda: (id: string, status: 'FECHADA' | 'ENTREGUE') => requisicao<unknown>(`/loja/encomendas/${id}`, { metodo: 'PATCH', corpo: { status } }),
  criarMaterial: (dados: { nome: string; quantidade: number; responsavel: string }) =>
    requisicao<{ material: { id: string } }>('/loja/materiais', { metodo: 'POST', corpo: dados }),
  emprestar: (id: string, para: string) => requisicao<void>(`/loja/materiais/${id}/emprestar`, { metodo: 'POST', corpo: { para } }),
  devolver: (id: string) => requisicao<void>(`/loja/materiais/${id}/devolver`, { metodo: 'POST' }),
}
