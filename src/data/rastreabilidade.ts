/**
 * Rastreabilidade — fonte única de verdade da galeria.
 *
 * Concentra, num só lugar, a ligação entre:
 *   tela ↔ requisito (RF / RN) ↔ entrevista ↔ validação.
 *
 * A galeria (`src/screens/Galeria.tsx`) consome estes dados para gerar os
 * badges de evidência dos cards e a matriz de rastreabilidade interativa.
 * Os documentos em `docs/` apontam para este arquivo como referência.
 *
 * Conteúdo espelhado de `docs/01-requisitos.md` (requisitos) e
 * `docs/validacao/roteiro-testes.txt` (validação). Mantenha os dois em sintonia.
 */
import { Globe2, IdCard, LogIn, ShieldCheck, Users, type LucideIcon } from 'lucide-react'

export type Prioridade = 'M' | 'S' | 'C' | 'W'
export type RequisitoTipo = 'RF' | 'RNF' | 'RN'

export type Requisito = {
  codigo: string
  grupo: string // RF-02, RNF-01, RN-01…
  titulo: string
  tipo: RequisitoTipo
  prioridade?: Prioridade
  criterio: string
  sugerido?: boolean
}

export type Entrevista = {
  id: string
  ator: string
  atorCurto: string
  pergunta: string
}

export type Validacao = {
  id: string
  tarefa: string
  criterio: string
  metrica: string
}

export type Tela = {
  n: string
  titulo: string
  path: string
  desc: string
  rf: string[] // códigos RF-xx.y atendidos
  rn: string[] // códigos RN-xx associados
  entrevistas: string[] // ids ENT-*
  validacoes: string[] // ids VAL-* (o roteiro por tela VAL-R é sempre somado)
}

export type GrupoTelas = {
  titulo: string
  descricao: string
  icon: LucideIcon
  telas: Tela[]
}

/* ------------------------------------------------------------------ */
/* Requisitos (espelho de docs/01-requisitos.md)                       */
/* ------------------------------------------------------------------ */

export const requisitos: Requisito[] = [
  // RF-01 — Autenticação e perfis
  { codigo: 'RF-01.1', grupo: 'RF-01', titulo: 'Autocadastro com dados acadêmicos', tipo: 'RF', prioridade: 'M', criterio: 'CPF único e e-mail @aluno.ifal.edu.br ou @ifal.edu.br; erros exibidos por campo.' },
  { codigo: 'RF-01.2', grupo: 'RF-01', titulo: 'Validação do e-mail por OTP de 6 dígitos', tipo: 'RF', prioridade: 'M', criterio: 'Código em até 1 min, válido por 10 min, com reenvio e limite de tentativas.' },
  { codigo: 'RF-01.3', grupo: 'RF-01', titulo: 'Login, logout e recuperação de senha', tipo: 'RF', prioridade: 'M', criterio: 'Sessão por token; recuperação invalida o código/link anterior.' },
  { codigo: 'RF-01.4', grupo: 'RF-01', titulo: 'Controle de acesso por papéis (RBAC)', tipo: 'RF', prioridade: 'M', criterio: 'Aluno não acessa rotas de atlética/coordenação; permissões elevadas só pelo Administrador.' },
  { codigo: 'RF-01.5', grupo: 'RF-01', titulo: 'Perfil do usuário e consentimento LGPD', tipo: 'RF', prioridade: 'M', criterio: 'Usuário vê/edita dados permitidos; consentimento registrado com data e versão.' },

  // RF-02 — Catálogo de modalidades
  { codigo: 'RF-02.1', grupo: 'RF-02', titulo: 'Listar modalidades ativas', tipo: 'RF', prioridade: 'M', criterio: 'Nome, categoria, local, dias, horários, instrutor e status.' },
  { codigo: 'RF-02.2', grupo: 'RF-02', titulo: 'Filtrar por categoria, local, dia e vagas', tipo: 'RF', prioridade: 'M', criterio: 'Filtros combinam entre si e limpam em um clique.' },
  { codigo: 'RF-02.3', grupo: 'RF-02', titulo: 'Exibir detalhe da modalidade', tipo: 'RF', prioridade: 'M', criterio: 'Descrição, turmas, vagas, pré-requisitos, equipamentos e professor.' },
  { codigo: 'RF-02.4', grupo: 'RF-02', titulo: 'Exibir locais e horários dos espaços', tipo: 'RF', prioridade: 'S', criterio: 'Cada turma informa local e faixa de horário; conflito de espaço sinalizado.' },
  { codigo: 'RF-02.5', grupo: 'RF-02', titulo: 'Exibir status de vagas em tempo real', tipo: 'RF', prioridade: 'M', criterio: 'Ao lotar, turma muda para “lotada” e oferece fila de espera.' },

  // RF-03 — Inscrição em turmas
  { codigo: 'RF-03.1', grupo: 'RF-03', titulo: 'Solicitar vaga em uma turma', tipo: 'RF', prioridade: 'M', criterio: 'Aluno autenticado escolhe turma, aceita o regulamento e recebe protocolo.' },
  { codigo: 'RF-03.2', grupo: 'RF-03', titulo: 'Validar capacidade máxima', tipo: 'RF', prioridade: 'M', criterio: 'Bloqueia inscrição acima da capacidade e oferece fila de espera.' },
  { codigo: 'RF-03.3', grupo: 'RF-03', titulo: 'Gerenciar fila de espera', tipo: 'RF', prioridade: 'M', criterio: 'Posição visível; promoção automática ao liberar vaga, com prazo de confirmação.' },
  { codigo: 'RF-03.4', grupo: 'RF-03', titulo: 'Bloquear conflito de dia e horário', tipo: 'RF', prioridade: 'M', criterio: 'Impede duas modalidades no mesmo dia/horário, com mensagem explicativa.' },
  { codigo: 'RF-03.5', grupo: 'RF-03', titulo: 'Cancelar solicitação/inscrição', tipo: 'RF', prioridade: 'S', criterio: 'Libera a vaga e registra o motivo; prazo mínimo de 24h antes do encontro.' },
  { codigo: 'RF-03.6', grupo: 'RF-03', titulo: 'Acompanhar status da solicitação', tipo: 'RF', prioridade: 'M', criterio: 'Pendente, ativa, fila, concluída, cancelada; reflete em até 5 s.' },
  { codigo: 'RF-03.7', grupo: 'RF-03', titulo: 'Emitir comprovante de inscrição', tipo: 'RF', prioridade: 'C', criterio: 'PDF/print com modalidade, turma, horário, local e protocolo.' },

  // RF-04 — Torneios e eventos
  { codigo: 'RF-04.1', grupo: 'RF-04', titulo: 'Listar torneios e eventos', tipo: 'RF', prioridade: 'M', criterio: 'Período, local, status, nº de equipes/jogos e filtros.' },
  { codigo: 'RF-04.2', grupo: 'RF-04', titulo: 'Exibir detalhe com chaves e resultados', tipo: 'RF', prioridade: 'M', criterio: 'Abas de visão geral, chaves, classificação, resultados e regulamento.' },
  { codigo: 'RF-04.3', grupo: 'RF-04', titulo: 'Criar e editar torneio', tipo: 'RF', prioridade: 'M', criterio: 'Nome, modalidade, período, local, formato e prazo de inscrição.' },
  { codigo: 'RF-04.4', grupo: 'RF-04', titulo: 'Inscrever equipes e atletas', tipo: 'RF', prioridade: 'M', criterio: 'Atleta só em uma equipe por modalidade.' },
  { codigo: 'RF-04.5', grupo: 'RF-04', titulo: 'Lançar e homologar resultados', tipo: 'RF', prioridade: 'M', criterio: 'Resultado homologado não é editado sem justificativa registrada em log.' },
  { codigo: 'RF-04.6', grupo: 'RF-04', titulo: 'Calcular classificação automaticamente', tipo: 'RF', prioridade: 'S', criterio: 'Pontos, saldo e desempate atualizados após homologação.' },
  { codigo: 'RF-04.7', grupo: 'RF-04', titulo: 'Publicar regulamento e documentos', tipo: 'RF', prioridade: 'S', criterio: 'Anexos disponíveis para download na página do torneio.' },

  // RF-05 — Passaporte esportivo
  { codigo: 'RF-05.1', grupo: 'RF-05', titulo: 'Exibir dados esportivos do estudante', tipo: 'RF', prioridade: 'M', criterio: 'Nome, matrícula, curso, modalidades ativas e desde quando pratica.' },
  { codigo: 'RF-05.2', grupo: 'RF-05', titulo: 'Exibir histórico de torneios', tipo: 'RF', prioridade: 'M', criterio: 'Lista cronológica com torneio, modalidade, resultado e data.' },
  { codigo: 'RF-05.3', grupo: 'RF-05', titulo: 'Exibir medalhas e conquistas', tipo: 'RF', prioridade: 'M', criterio: 'Contagem por tipo e detalhe do evento.' },
  { codigo: 'RF-05.4', grupo: 'RF-05', titulo: 'Exibir frequência por modalidade', tipo: 'RF', prioridade: 'M', criterio: 'Percentual por turma, com alerta abaixo de 75%.' },
  { codigo: 'RF-05.5', grupo: 'RF-05', titulo: 'Exibir estatísticas básicas', tipo: 'RF', prioridade: 'S', criterio: 'Treinos, provas, pódios e participação por modalidade.' },
  { codigo: 'RF-05.6', grupo: 'RF-05', titulo: 'Compartilhar/exportar o passaporte', tipo: 'RF', prioridade: 'C', criterio: 'Link público somente leitura ou PDF com dados esportivos.' },

  // RF-06 — Notícias e editais
  { codigo: 'RF-06.1', grupo: 'RF-06', titulo: 'Listar notícias, editais e comunicados', tipo: 'RF', prioridade: 'M', criterio: 'Ordenação por data, filtro por categoria e busca.' },
  { codigo: 'RF-06.2', grupo: 'RF-06', titulo: 'Exibir detalhe da publicação', tipo: 'RF', prioridade: 'M', criterio: 'Título, data, autor, conteúdo, anexos e links relacionados.' },
  { codigo: 'RF-06.3', grupo: 'RF-06', titulo: 'Publicar conteúdo', tipo: 'RF', prioridade: 'M', criterio: 'Rascunho, publicação e destaque; autoria registrada.' },
  { codigo: 'RF-06.4', grupo: 'RF-06', titulo: 'Destacar publicação na home', tipo: 'RF', prioridade: 'S', criterio: 'No máximo 1 destaque principal por vez.' },
  { codigo: 'RF-06.5', grupo: 'RF-06', titulo: 'Anexar editais em PDF', tipo: 'RF', prioridade: 'S', criterio: 'Download disponível e link validado.' },

  // RF-07 — Relatórios da coordenação
  { codigo: 'RF-07.1', grupo: 'RF-07', titulo: 'Lista de inscritos por esporte/turma', tipo: 'RF', prioridade: 'M', criterio: 'Filtro por modalidade, turma e período; totais conferem com a base.' },
  { codigo: 'RF-07.2', grupo: 'RF-07', titulo: 'Relatório de ocupação de horários', tipo: 'RF', prioridade: 'M', criterio: 'Percentual por faixa de horário e por espaço.' },
  { codigo: 'RF-07.3', grupo: 'RF-07', titulo: 'Relatório de fila de espera', tipo: 'RF', prioridade: 'S', criterio: 'Posição, tempo de espera e status.' },
  { codigo: 'RF-07.4', grupo: 'RF-07', titulo: 'Indicadores gerais', tipo: 'RF', prioridade: 'S', criterio: 'Inscrições, ocupação média, atléticas ativas e pendências.' },

  // RF-08 — Exportação de dados
  { codigo: 'RF-08.1', grupo: 'RF-08', titulo: 'Exportar CSV', tipo: 'RF', prioridade: 'M', criterio: 'Cabeçalho, separador compatível com Excel e dados do período.' },
  { codigo: 'RF-08.2', grupo: 'RF-08', titulo: 'Exportar PDF', tipo: 'RF', prioridade: 'S', criterio: 'Título, período, totais e data de geração.' },
  { codigo: 'RF-08.3', grupo: 'RF-08', titulo: 'Restringir e auditar exportações', tipo: 'RF', prioridade: 'M', criterio: 'Apenas coordenação/admin exporta; ação registrada em log.' },

  // RF-09 — Busca e filtros
  { codigo: 'RF-09.1', grupo: 'RF-09', titulo: 'Busca textual', tipo: 'RF', prioridade: 'M', criterio: 'Nome, local, professor e termos parciais, sem diferenciar maiúsculas.' },
  { codigo: 'RF-09.2', grupo: 'RF-09', titulo: 'Filtros combináveis', tipo: 'RF', prioridade: 'M', criterio: 'Estado dos filtros visível e limpável.' },
  { codigo: 'RF-09.3', grupo: 'RF-09', titulo: 'Ordenação de resultados', tipo: 'RF', prioridade: 'C', criterio: 'Por relevância, data, nome e vagas.' },

  // RF-04.8 — extensão de torneios (amistosos externos)
  { codigo: 'RF-04.8', grupo: 'RF-04', titulo: 'Amistosos com atléticas externas', tipo: 'RF', prioridade: 'C', criterio: 'Convite registrado e jogo externo aparece no calendário de torneios.' },

  // RF-11 — Registro de presença e frequência (promovido)
  { codigo: 'RF-11.1', grupo: 'RF-11', titulo: 'Check-in de presença por treino', tipo: 'RF', prioridade: 'M', criterio: 'Atleta confirma presença a partir de minutos antes do treino, com registro datado.' },
  { codigo: 'RF-11.2', grupo: 'RF-11', titulo: 'Registro de presença pelo professor', tipo: 'RF', prioridade: 'M', criterio: 'Professor/coordenação marca presente/falta por sessão, sem planilhas externas.' },
  { codigo: 'RF-11.3', grupo: 'RF-11', titulo: 'Justificativa de falta', tipo: 'RF', prioridade: 'S', criterio: 'Atleta anexa justificativa; falta justificada não conta para o desligamento.' },
  { codigo: 'RF-11.4', grupo: 'RF-11', titulo: 'Alerta e desligamento por frequência baixa', tipo: 'RF', prioridade: 'M', criterio: 'Abaixo de 75%, alerta; mantendo-se, desliga e libera a vaga para a fila.' },

  // RF-13 — Gestão de espaços e reservas
  { codigo: 'RF-13.1', grupo: 'RF-13', titulo: 'Cadastrar espaços esportivos', tipo: 'RF', prioridade: 'S', criterio: 'Espaço com nome, tipo, capacidade e responsável.' },
  { codigo: 'RF-13.2', grupo: 'RF-13', titulo: 'Exibir disponibilidade e reservas', tipo: 'RF', prioridade: 'S', criterio: 'Grade semanal com horários livres/ocupados e conflito com aulas sinalizado.' },
  { codigo: 'RF-13.3', grupo: 'RF-13', titulo: 'Reservar espaço para treino/evento', tipo: 'RF', prioridade: 'S', criterio: 'Reserva evita sobreposição e informa conflito com a grade acadêmica.' },

  // RF-14 — Loja e estoque da atlética
  { codigo: 'RF-14.1', grupo: 'RF-14', titulo: 'Controlar estoque de itens', tipo: 'RF', prioridade: 'C', criterio: 'Item com nome, preço, quantidade e alerta de estoque baixo.' },
  { codigo: 'RF-14.2', grupo: 'RF-14', titulo: 'Registrar encomendas coletivas', tipo: 'RF', prioridade: 'C', criterio: 'Formulário registra quantidade e personalização (nome/número em camisas).' },
  { codigo: 'RF-14.3', grupo: 'RF-14', titulo: 'Controlar materiais esportivos', tipo: 'RF', prioridade: 'C', criterio: 'Material com responsável e status (disponível/emprestado).' },

  // RF-15 — Gamificação e engajamento
  { codigo: 'RF-15.1', grupo: 'RF-15', titulo: 'Ranking de atividades físicas', tipo: 'RF', prioridade: 'C', criterio: 'Pontuação por atividade registrada e ranking mensal visível ao atleta.' },
  { codigo: 'RF-15.2', grupo: 'RF-15', titulo: 'Conquistas digitais', tipo: 'RF', prioridade: 'C', criterio: 'Medalhas/conquistas virtuais por marcos, exibidas no passaporte.' },

  // Requisitos sugeridos (fora do escopo atual)
  { codigo: 'RF-10', grupo: 'RF-10', titulo: 'Notificações transacionais e central de avisos', tipo: 'RF', prioridade: 'S', criterio: 'OTP, confirmação de inscrição, promoção da fila e resultado homologado.', sugerido: true },
  { codigo: 'RF-12', grupo: 'RF-12', titulo: 'Auditoria de ações administrativas', tipo: 'RF', prioridade: 'S', criterio: 'Prevista na EAP e na RN-03; requer tela e exportação próprias.', sugerido: true },

  // RN — Regras de negócio
  { codigo: 'RN-01', grupo: 'RN-01', titulo: 'Limite de vagas e fila de espera', tipo: 'RN', criterio: 'Ao lotar, nova solicitação entra na fila; ao cancelar, o primeiro é promovido com 24h para confirmar.' },
  { codigo: 'RN-02', grupo: 'RN-02', titulo: 'Conflito de horário', tipo: 'RN', criterio: 'Sistema compara dia + faixa de horário e bloqueia sobreposição.' },
  { codigo: 'RN-03', grupo: 'RN-03', titulo: 'Resultado homologado é imutável', tipo: 'RN', criterio: 'Edição exige perfil autorizado, justificativa e gera log com antes/depois.' },
  { codigo: 'RN-04', grupo: 'RN-04', titulo: 'Unicidade documental e vínculo acadêmico', tipo: 'RN', criterio: 'CPF único; e-mail institucional validado por OTP; matrícula/SIAPE obrigatória.' },
  { codigo: 'RN-05', grupo: 'RN-05', titulo: 'Criação de atlética e permissões', tipo: 'RN', criterio: 'Atlética criada/aprovada por Administrador/Coordenação; representantes associados depois.' },
  { codigo: 'RN-06', grupo: 'RN-06', titulo: 'Disponibilidade dos dados', tipo: 'RN', criterio: 'Alterações homologadas refletem em até 5 s nas telas de modalidades, torneios e perfil.' },
  { codigo: 'RN-07', grupo: 'RN-07', titulo: 'Frequência mínima de 75%', tipo: 'RN', criterio: 'Abaixo de 75%: alerta; mantendo-se, desligamento e liberação da vaga para a fila.' },
  { codigo: 'RN-08', grupo: 'RN-08', titulo: 'Vínculo esportivo único', tipo: 'RN', criterio: 'Um atleta por equipe e por modalidade; 8 a 14 atletas por equipe.', sugerido: true },
  { codigo: 'RN-09', grupo: 'RN-09', titulo: 'Homologação e grade oficial', tipo: 'RN', criterio: 'Resultados e inscrições: ADMIN/ATLETICA. Modalidade, turma e horário: somente ADMIN. Atlética e papéis: somente ADMIN.' },

  // RNF — Requisitos não funcionais
  { codigo: 'RNF-01', grupo: 'RNF-01', titulo: 'Desempenho', tipo: 'RNF', criterio: 'p95 < 2 s em rede institucional; API < 500 ms em consultas simples.' },
  { codigo: 'RNF-02', grupo: 'RNF-02', titulo: 'Usabilidade', tipo: 'RNF', criterio: 'Encontrar modalidade ou torneio em até 3 cliques.' },
  { codigo: 'RNF-03', grupo: 'RNF-03', titulo: 'Segurança', tipo: 'RNF', criterio: 'Argon2id/BCrypt, JWT, HTTPS, proteção SQLi/XSS/CSRF, rate limit no login.' },
  { codigo: 'RNF-04', grupo: 'RNF-04', titulo: 'Disponibilidade', tipo: 'RNF', criterio: '99,5% no horário acadêmico (07h–22h), sem travamentos críticos.' },
  { codigo: 'RNF-05', grupo: 'RNF-05', titulo: 'Backup', tipo: 'RNF', criterio: 'Diário, RPO 24h, RTO 4h, restauração testada e registrada.' },
  { codigo: 'RNF-06', grupo: 'RNF-06', titulo: 'Acessibilidade', tipo: 'RNF', criterio: 'WCAG 2.1 AA / eMAG: contraste ≥ 4,5:1, foco visível, teclado, alt text. Aplica-se a todas as telas.', sugerido: true },
  { codigo: 'RNF-07', grupo: 'RNF-07', titulo: 'Responsividade', tipo: 'RNF', criterio: '360 px a 1920 px, sem scroll horizontal. Aplica-se a todas as telas.', sugerido: true },
  { codigo: 'RNF-08', grupo: 'RNF-08', titulo: 'Compatibilidade', tipo: 'RNF', criterio: 'Chrome, Firefox e Edge (últimas 2 versões).' },
  { codigo: 'RNF-09', grupo: 'RNF-09', titulo: 'Privacidade/LGPD', tipo: 'RNF', criterio: 'Minimização, consentimento, retenção definida, relatórios anonimizados.', sugerido: true },
  { codigo: 'RNF-10', grupo: 'RNF-10', titulo: 'Observabilidade', tipo: 'RNF', criterio: 'Logs estruturados, correlation id, métricas de erro e alertas.', sugerido: true },
  { codigo: 'RNF-11', grupo: 'RNF-11', titulo: 'Manutenibilidade', tipo: 'RNF', criterio: 'Cobertura ≥ 70% nas regras de negócio, lint e tipagem estrita.', sugerido: true },
  { codigo: 'RNF-12', grupo: 'RNF-12', titulo: 'SEO das páginas públicas', tipo: 'RNF', criterio: 'Título, descrição, Open Graph e sitemap.', sugerido: true },
]

/** Títulos dos grupos funcionais, usados nos cabeçalhos da matriz. */
export const titulosRf: Record<string, string> = {
  'RF-01': 'Autenticação e perfis',
  'RF-02': 'Catálogo de modalidades',
  'RF-03': 'Inscrição em turmas',
  'RF-04': 'Torneios e eventos',
  'RF-05': 'Perfil do aluno-atleta (Passaporte Esportivo)',
  'RF-06': 'Notícias e editais',
  'RF-07': 'Relatórios da coordenação',
  'RF-08': 'Exportação de dados',
  'RF-09': 'Busca e filtros',
  'RF-11': 'Registro de presença e frequência',
  'RF-13': 'Gestão de espaços e reservas',
  'RF-14': 'Loja e estoque da atlética',
  'RF-15': 'Gamificação e engajamento',
}

/* ------------------------------------------------------------------ */
/* Entrevistas (espelho da seção 8 de docs/01-requisitos.md)           */
/* ------------------------------------------------------------------ */

export const entrevistas: Entrevista[] = [
  // Coordenação de esportes
  { id: 'ENT-C1', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Quais modalidades, turmas, horários e espaços estão ativos hoje?' },
  { id: 'ENT-C2', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Como as vagas são controladas e o que acontece quando lotam?' },
  { id: 'ENT-C3', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Quais documentos e regras o aluno precisa cumprir para se matricular?' },
  { id: 'ENT-C4', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Como a frequência é registrada e cobrada?' },
  { id: 'ENT-C5', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Quem pode criar turmas, homologar resultados e exportar relatórios?' },
  { id: 'ENT-C6', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Como os torneios são organizados e divulgados?' },
  { id: 'ENT-C7', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Quais relatórios a coordenação precisa emitir e com que frequência?' },
  { id: 'ENT-C8', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Quais dados são sensíveis e como devem aparecer em relatórios públicos?' },
  { id: 'ENT-C9', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'O que não pode faltar no primeiro semestre de uso?' },
  { id: 'ENT-C10', ator: 'Coordenação de esportes', atorCurto: 'Coordenação', pergunta: 'Que indicador faria você considerar o projeto um sucesso?' },
  // Representantes de atlética
  { id: 'ENT-A1', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Como a atlética se organiza e quem são os representantes?' },
  { id: 'ENT-A2', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Como vocês cadastram equipes e vinculam atletas hoje?' },
  { id: 'ENT-A3', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Quais informações são mais difíceis de manter atualizadas?' },
  { id: 'ENT-A4', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Como funcionam as inscrições e a comunicação dos torneios?' },
  { id: 'ENT-A5', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Quem pode lançar e homologar resultados?' },
  { id: 'ENT-A6', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Que permissões a atlética precisa ter — e o que não deve poder fazer?' },
  { id: 'ENT-A7', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'O que ajudaria a reduzir o retrabalho com planilhas e mensagens?' },
  { id: 'ENT-A8', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Como vocês divulgam notícias e editais para os alunos?' },
  { id: 'ENT-A9', ator: 'Representantes de atlética', atorCurto: 'Atlética', pergunta: 'Como vocês controlam estoque e pedidos de produtos (camisas, canecas, materiais)?' },
  // Alunos-atletas
  { id: 'ENT-AL1', ator: 'Alunos-atletas', atorCurto: 'Alunos', pergunta: 'Como você descobre modalidades, horários e vagas hoje?' },
  { id: 'ENT-AL2', ator: 'Alunos-atletas', atorCurto: 'Alunos', pergunta: 'O que mais te impede de se inscrever?' },
  { id: 'ENT-AL3', ator: 'Alunos-atletas', atorCurto: 'Alunos', pergunta: 'O que você gostaria de ver no seu histórico esportivo?' },
  { id: 'ENT-AL4', ator: 'Alunos-atletas', atorCurto: 'Alunos', pergunta: 'Como prefere ser avisado sobre vagas, fila e resultados?' },
  { id: 'ENT-AL5', ator: 'Alunos-atletas', atorCurto: 'Alunos', pergunta: 'O que tornaria o uso do celular confortável no dia a dia?' },
  { id: 'ENT-AL6', ator: 'Alunos-atletas', atorCurto: 'Alunos', pergunta: 'Que informação você nunca deixaria pública no seu perfil?' },
]

/* ------------------------------------------------------------------ */
/* Validação (plano da seção 9 + roteiro de testes)                    */
/* ------------------------------------------------------------------ */

export const validacoes: Validacao[] = [
  { id: 'VAL-R', tarefa: 'Roteiro de testes por tela', criterio: 'Cada uma das 21 telas tem checklist próprio (fluxos, filtros e casos de borda).', metrica: 'Sucesso/falha por tela · docs/validacao/roteiro-testes.txt' },
  { id: 'VAL-1', tarefa: 'Encontrar a modalidade Natação e conferir os horários', criterio: 'Chega ao detalhe em ≤ 3 cliques.', metrica: 'Sucesso, cliques, tempo' },
  { id: 'VAL-2', tarefa: 'Solicitar vaga na turma com disponibilidade', criterio: 'Conclui a solicitação e entende o status.', metrica: 'Sucesso, erros' },
  { id: 'VAL-3', tarefa: 'Consultar a posição na fila de espera', criterio: 'Localiza a informação em ≤ 2 cliques.', metrica: 'Sucesso, tempo' },
  { id: 'VAL-4', tarefa: 'Consultar o passaporte e identificar a frequência', criterio: 'Encontra frequência e medalhas.', metrica: 'Sucesso' },
  { id: 'VAL-5', tarefa: 'Como atlética, localizar e homologar uma inscrição', criterio: 'Conclui a ação sem ajuda.', metrica: 'Sucesso, erros' },
]

/* ------------------------------------------------------------------ */
/* Telas — a declaração de cada tela é a fonte das ligações            */
/* ------------------------------------------------------------------ */

export const grupos: GrupoTelas[] = [
  {
    titulo: 'Público',
    descricao: 'Descoberta de modalidades, torneios, notícias e editais.',
    icon: Globe2,
    telas: [
      { n: '01', titulo: 'Home', path: '/', desc: 'Hero, destaques, próximos torneios e notícias.', rf: ['RF-02.1', 'RF-06.1', 'RF-06.4'], rn: [], entrevistas: ['ENT-AL1', 'ENT-C9'], validacoes: ['VAL-1'] },
      { n: '02', titulo: 'Catálogo de modalidades', path: '/modalidades', desc: 'Busca, filtros por categoria, local e dia.', rf: ['RF-02.1', 'RF-02.2', 'RF-02.5', 'RF-09.1', 'RF-09.2', 'RF-09.3'], rn: ['RN-06'], entrevistas: ['ENT-AL1', 'ENT-AL5', 'ENT-C1'], validacoes: ['VAL-1'] },
      { n: '03', titulo: 'Detalhe da modalidade', path: '/modalidades/natacao', desc: 'Horários, turmas, vagas, pré-requisitos e professor.', rf: ['RF-02.3', 'RF-02.4', 'RF-02.5', 'RF-03.2'], rn: ['RN-01', 'RN-06'], entrevistas: ['ENT-AL1', 'ENT-C1', 'ENT-C2'], validacoes: ['VAL-1', 'VAL-2'] },
      { n: '04', titulo: 'Solicitação de vaga', path: '/modalidades/natacao/inscricao', desc: 'Stepper com turma, conflito de horário e confirmação.', rf: ['RF-03.1', 'RF-03.2', 'RF-03.4'], rn: ['RN-01', 'RN-02'], entrevistas: ['ENT-AL2', 'ENT-C2', 'ENT-C3'], validacoes: ['VAL-2'] },
      { n: '05', titulo: 'Torneios', path: '/torneios', desc: 'Lista, destaque, calendário e filtros por status.', rf: ['RF-04.1', 'RF-04.7', 'RF-04.8', 'RF-09.1', 'RF-09.2', 'RF-09.3'], rn: ['RN-06'], entrevistas: ['ENT-C6', 'ENT-A4'], validacoes: [] },
      { n: '06', titulo: 'Detalhe do torneio', path: '/torneios/jogos-internos-2026', desc: 'Chaves, classificação, resultados e regulamento.', rf: ['RF-04.2', 'RF-04.6', 'RF-04.7', 'RF-04.8', 'RF-06.5'], rn: ['RN-06'], entrevistas: ['ENT-C6'], validacoes: [] },
      { n: '23', titulo: 'Detalhe da notícia', path: '/noticias/copa-das-atleticas-inscricoes', desc: 'Conteúdo completo, autoria, data e anexos do edital.', rf: ['RF-06.2', 'RF-06.5'], rn: [], entrevistas: ['ENT-A8'], validacoes: [] },
      { n: '07', titulo: 'Notícias e editais', path: '/noticias', desc: 'Destaque, filtros, editais e canais oficiais.', rf: ['RF-06.1', 'RF-06.2', 'RF-06.3', 'RF-06.5', 'RF-09.1', 'RF-09.2'], rn: [], entrevistas: ['ENT-A8'], validacoes: [] },
    ],
  },
  {
    titulo: 'Acesso',
    descricao: 'Cadastro com e-mail institucional e verificação por código.',
    icon: LogIn,
    telas: [
      { n: '08', titulo: 'Entrar e criar conta', path: '/entrar', desc: 'Login e cadastro com validação de domínio institucional.', rf: ['RF-01.1', 'RF-01.3', 'RF-01.5'], rn: ['RN-04'], entrevistas: ['ENT-AL2', 'ENT-C8'], validacoes: [] },
      { n: '09', titulo: 'Verificação OTP', path: '/verificar', desc: 'Código de 6 dígitos, reenvio e segurança.', rf: ['RF-01.2'], rn: ['RN-04'], entrevistas: ['ENT-C8'], validacoes: [] },
      { n: '22', titulo: 'Recuperação de senha', path: '/recuperar-senha', desc: 'Código por e-mail e nova senha; encerra as sessões abertas.', rf: ['RF-01.3'], rn: ['RN-04'], entrevistas: ['ENT-C8'], validacoes: [] },
    ],
  },
  {
    titulo: 'Aluno-atleta',
    descricao: 'Acompanhamento das turmas e do passaporte esportivo.',
    icon: IdCard,
    telas: [
      { n: '10', titulo: 'Dashboard do aluno', path: '/app', desc: 'Próximo treino, modalidades ativas e avisos.', rf: ['RF-03.3', 'RF-03.6', 'RF-05.4', 'RF-11.4', 'RF-15.1'], rn: ['RN-06'], entrevistas: ['ENT-AL4', 'ENT-AL5', 'ENT-C9'], validacoes: ['VAL-3', 'VAL-4'] },
      { n: '11', titulo: 'Minhas inscrições', path: '/app/inscricoes', desc: 'Status, frequência, fila de espera e cancelamento.', rf: ['RF-03.3', 'RF-03.5', 'RF-03.6', 'RF-03.7', 'RF-05.4', 'RF-11.4'], rn: ['RN-01', 'RN-06'], entrevistas: ['ENT-AL4', 'ENT-AL5', 'ENT-C4'], validacoes: ['VAL-3'] },
      { n: '12', titulo: 'Passaporte esportivo', path: '/app/atleta', desc: 'Linha do tempo, medalhas, histórico e frequência.', rf: ['RF-01.5', 'RF-05.1', 'RF-05.2', 'RF-05.3', 'RF-05.4', 'RF-05.5', 'RF-05.6', 'RF-15.1', 'RF-15.2'], rn: ['RN-06'], entrevistas: ['ENT-AL3', 'ENT-AL5', 'ENT-AL6', 'ENT-C4', 'ENT-C8'], validacoes: ['VAL-4'] },
      { n: '19', titulo: 'Presença e faltas', path: '/app/presenca', desc: 'Check-in do treino, chamada e alerta de frequência mínima.', rf: ['RF-11.1', 'RF-11.2', 'RF-11.3', 'RF-11.4'], rn: ['RN-07'], entrevistas: ['ENT-C4', 'ENT-AL4'], validacoes: [] },
    ],
  },
  {
    titulo: 'Atlética',
    descricao: 'Gestão de equipes, atletas, torneios e comunicados.',
    icon: Users,
    telas: [
      { n: '13', titulo: 'Painel da atlética', path: '/gestao', desc: 'Indicadores, homologações, equipes e próximos jogos.', rf: ['RF-01.4', 'RF-06.3'], rn: ['RN-05', 'RN-09'], entrevistas: ['ENT-A1', 'ENT-A3', 'ENT-A6', 'ENT-A7', 'ENT-A8'], validacoes: ['VAL-5'] },
      { n: '14', titulo: 'Equipes e atletas', path: '/gestao/equipes', desc: 'Seleção de equipe, elenco, frequência e vínculos.', rf: ['RF-01.4', 'RF-04.4'], rn: ['RN-05', 'RN-08'], entrevistas: ['ENT-A1', 'ENT-A2', 'ENT-A3', 'ENT-A7'], validacoes: ['VAL-5'] },
      { n: '15', titulo: 'Gestão de torneio', path: '/gestao/torneios/jogos-internos-2026', desc: 'Chaves, lançamento de resultados, inscrições e configurações.', rf: ['RF-01.4', 'RF-04.3', 'RF-04.4', 'RF-04.5'], rn: ['RN-03', 'RN-05', 'RN-09'], entrevistas: ['ENT-A4', 'ENT-A5', 'ENT-A6', 'ENT-A7', 'ENT-C6'], validacoes: ['VAL-5'] },
      { n: '24', titulo: 'Torneios da atlética', path: '/gestao/torneios', desc: 'Torneios organizados e disputados, com criação de novo torneio.', rf: ['RF-04.1', 'RF-04.3'], rn: ['RN-05', 'RN-09'], entrevistas: ['ENT-A4', 'ENT-C6'], validacoes: [] },
      { n: '25', titulo: 'Publicações', path: '/gestao/noticias', desc: 'Rascunho, publicação e anexos de notícias e comunicados (modo integrado).', rf: ['RF-06.3', 'RF-06.4', 'RF-06.5'], rn: [], entrevistas: ['ENT-A8'], validacoes: [] },
      { n: '21', titulo: 'Loja e estoque', path: '/gestao/loja', desc: 'Estoque de camisas, canecas, materiais e encomendas.', rf: ['RF-14.1', 'RF-14.2', 'RF-14.3'], rn: [], entrevistas: ['ENT-A9'], validacoes: [] },
    ],
  },
  {
    titulo: 'Coordenação e administração',
    descricao: 'Visão gerencial, controle de turmas e auditoria.',
    icon: ShieldCheck,
    telas: [
      { n: '16', titulo: 'Painel administrativo', path: '/admin', desc: 'Indicadores, ocupação, homologações e saúde do sistema.', rf: ['RF-01.4', 'RF-07.1', 'RF-07.2', 'RF-07.4'], rn: [], entrevistas: ['ENT-C5', 'ENT-C7', 'ENT-C9', 'ENT-C10'], validacoes: [] },
      { n: '17', titulo: 'Modalidades e turmas', path: '/admin/modalidades', desc: 'Catálogo, nova modalidade, abertura e edição de turmas, inscrições abertas/encerradas e ocupação.', rf: ['RF-01.4', 'RF-02.4'], rn: ['RN-01', 'RN-09'], entrevistas: ['ENT-C1', 'ENT-C2'], validacoes: [] },
      { n: '18', titulo: 'Relatórios e auditoria', path: '/admin/relatorios', desc: 'Gráficos, exportação CSV/PDF e log de ações.', rf: ['RF-01.4', 'RF-07.1', 'RF-07.2', 'RF-07.3', 'RF-08.1', 'RF-08.2', 'RF-08.3'], rn: ['RN-03'], entrevistas: ['ENT-C4', 'ENT-C5', 'ENT-C7', 'ENT-C8', 'ENT-C10'], validacoes: [] },
      { n: '26', titulo: 'Chamada', path: '/admin/chamada', desc: 'Presença e falta por encontro, com alerta e desligamento por frequência (modo integrado).', rf: ['RF-11.2', 'RF-11.4'], rn: ['RN-07'], entrevistas: ['ENT-C4'], validacoes: [] },
      { n: '27', titulo: 'Usuários e atléticas', path: '/admin/usuarios', desc: 'Papéis, vínculo de representante e criação de atlética (modo integrado).', rf: ['RF-01.4'], rn: ['RN-05'], entrevistas: ['ENT-C5'], validacoes: [] },
      { n: '20', titulo: 'Espaços e reservas', path: '/admin/espacos', desc: 'Disponibilidade de quadras, horários e conflito com aulas.', rf: ['RF-13.1', 'RF-13.2', 'RF-13.3'], rn: ['RN-06'], entrevistas: ['ENT-C1'], validacoes: [] },
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Relato da entrevista (docs/rf-aluna)                                */
/* ------------------------------------------------------------------ */

export type Depoimento = {
  quote: string
  contexto: string
  requisitos: string[] // códigos de grupo (RF-02, RN-07, RF-15…) relacionados
}

export const relatoEntrevista = {
  avatar: '/images/lorelei-1795800305238.png',
  nome: 'Letícia',
  papel: 'Presidente da Atlética Overclock',
  contexto: 'Atleta de natação · Sistemas de Informação · IFAL Campus Maceió',
  fonte: 'docs/rf-aluna (entrevistas P.1 e P.2)',
  resumo:
    'Fala sob dois papéis — presidente de atlética e aluna-atleta — e confirma as dores que as telas atacam: inscrição informal, falta de catálogo, presença no “olhômetro” e divulgação fragmentada.',
  prioridades: ['Modalidades com horários e locais', 'Chamada de presença e controle de faltas', 'Perfil do atleta com histórico e medalhas'],
  depoimentos: [
    {
      quote:
        'Hoje não existe uma tabela de horários, nem um jeito de ver os esportes disponíveis. Só consegui me inscrever porque fui falar direto com o professor.',
      contexto: 'Descoberta e inscrição',
      requisitos: ['RF-02', 'RF-03'],
    },
    {
      quote:
        'Não é justo alguém se inscrever, nunca aparecer e ocupar uma vaga. O professor tem um limite de faltas; se não justificar, a vaga vai para outra pessoa.',
      contexto: 'Presença e frequência',
      requisitos: ['RF-11', 'RN-07'],
    },
    {
      quote:
        'Seria legal algo como o Strava: desafios de atividade física e, no fim, um ganhador do mês. Incentiva a saúde e tira do sedentarismo.',
      contexto: 'Gamificação',
      requisitos: ['RF-15'],
    },
    {
      quote:
        'Já tive conflito de treino com aula. Precisamos de horários fixos e de saber a disponibilidade das quadras.',
      contexto: 'Espaços e horários',
      requisitos: ['RF-13'],
    },
    {
      quote:
        'Pra fazer pedidos de camisa, abrimos formulário pra saber quantas pessoas vão querer, com nome e número. O controle ainda é na planilha.',
      contexto: 'Loja e estoque da atlética',
      requisitos: ['RF-14'],
    },
  ],
}

export const wireframes = [
  { n: '01', titulo: 'Home', arquivo: '01-home.svg' },
  { n: '02', titulo: 'Catálogo de modalidades', arquivo: '02-catalogo.svg' },
  { n: '03', titulo: 'Detalhe da modalidade', arquivo: '03-modalidade.svg' },
  { n: '04', titulo: 'Solicitação de vaga', arquivo: '04-inscricao.svg' },
  { n: '05', titulo: 'Login e OTP', arquivo: '05-acesso.svg' },
  { n: '06', titulo: 'Dashboard do aluno', arquivo: '06-dashboard-aluno.svg' },
  { n: '07', titulo: 'Passaporte esportivo', arquivo: '07-passaporte.svg' },
  { n: '08', titulo: 'Painel administrativo', arquivo: '08-painel-admin.svg' },
]

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export const todasTelas: Tela[] = grupos.flatMap((grupo) => grupo.telas)

export function telasDoRequisito(codigo: string): Tela[] {
  return todasTelas.filter((tela) => tela.rf.includes(codigo) || tela.rn.includes(codigo))
}

export function requisitoPorCodigo(codigo: string): Requisito | undefined {
  return requisitos.find((requisito) => requisito.codigo === codigo)
}

export function entrevistaPorId(id: string): Entrevista | undefined {
  return entrevistas.find((entrevista) => entrevista.id === id)
}

export function validacaoPorId(id: string): Validacao | undefined {
  return validacoes.find((validacao) => validacao.id === id)
}

/** Resumo dos códigos RF de uma tela, no nível de grupo (ex.: RF-02 · RF-06). */
export function resumoRf(codigos: string[]): string[] {
  const gruposUnicos = new Set(
    codigos.filter((codigo) => codigo.startsWith('RF-')).map((codigo) => codigo.split('.')[0]),
  )
  return [...gruposUnicos]
}

/** Toda tela passa pelo roteiro de testes; soma-se o id global VAL-R aos específicos. */
export function validacoesDaTela(tela: Tela): Validacao[] {
  return ['VAL-R', ...tela.validacoes]
    .map((id) => validacaoPorId(id))
    .filter((validacao): validacao is Validacao => Boolean(validacao))
}

export function entrevistasDaTela(tela: Tela): Entrevista[] {
  return tela.entrevistas
    .map((id) => entrevistaPorId(id))
    .filter((entrevista): entrevista is Entrevista => Boolean(entrevista))
}

/** RF aprovados (exclui os "sugeridos") e cobertura por telas. */
export const rfAprovados = requisitos.filter((requisito) => requisito.tipo === 'RF' && !requisito.sugerido)
export const rfSugeridos = requisitos.filter((requisito) => requisito.tipo === 'RF' && requisito.sugerido)
export const rfCobertos = rfAprovados.filter((requisito) => telasDoRequisito(requisito.codigo).length > 0)
