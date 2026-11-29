# Roteiro do vídeo: apresentação do TAP e demonstração do sistema

**Projeto:** IF Esportes · **Atividade:** Apresentação do Projeto e Demonstração do Sistema (BSI)
**Versão:** 1.0 · 29/11/2026

> O roteiro segue a ordem obrigatória da atividade. Para cada item, indica **o que mostrar na tela**, **o que falar** e **onde está no código**. Os tempos são proporcionais: ajuste ao limite definido pelo professor (o enunciado deixou o valor em branco). A coluna "Quem" é para a equipe distribuir. **Todos os integrantes precisam falar.**
>
> Itens marcados com ⚠️ dependem de conteúdo do **TAP**, que não está versionado no repositório. Confira com o documento oficial antes de gravar.

---

## 0. Preparação (antes de gravar)

```bash
docker compose -f infra/docker-compose.yml up -d     # Postgres + Mailpit
cd api && npm run db:reset && npm run dev            # API limpa, com seed (terminal 1)
npm run dev                                          # front em modo integrado (terminal 2, raiz, .env com VITE_API_URL=/api)
```

Deixe abertas as abas:

1. `http://localhost:5173` (app)
2. `http://localhost:8025` (Mailpit: e-mail com o código OTP)
3. VS Code com `api/src`
4. Opcional: `npm run db:studio` em `api/` (Prisma Studio, para mostrar as tabelas)
5. Opcional: DevTools → **Application → Cookies** e **Network**

Contas (senha `Esportes@2026`): `marina.cavalcante@aluno.ifal.edu.br` (aluno), `thomas.pinheiro@aluno.ifal.edu.br` (atlética), `carlos.roque@ifal.edu.br` (admin).

Rode `npm run db:reset` antes de **cada** tomada de gravação: os cenários abaixo dependem do estado inicial do seed.

---

## Parte 1: Projeto e TAP (~35% do tempo)

| # | Item obrigatório | Tela / material | Fala-chave | Fonte | Quem |
|---|---|---|---|---|---|
| 1.1 | **Problema, objetivo e público-alvo** | Home do app + `/galeria` (card da entrevista) | Hoje a inscrição é informal (falar com o professor), não há catálogo de horários, a presença é no "olhômetro" e a divulgação é fragmentada. O objetivo é centralizar modalidades, turmas, inscrições, torneios e o passaporte do atleta. Os públicos são visitante, aluno-atleta, atlética e coordenação. Citar a entrevista com a Letícia (presidente da Atlética Overclock): *"Só consegui me inscrever porque fui falar direto com o professor."* | README, `docs/01-requisitos.md` §1, `src/data/rastreabilidade.ts` (`relatoEntrevista`) | |
| 1.2 | **Tecnologias e justificativas** | Slide/tabela ou `docs/05` §1 | Front em React 19 + TypeScript + Vite + Tailwind. API em Node + TypeScript + Express 5, com uma só linguagem no projeto inteiro. PostgreSQL pelas transações e travas de linha (vagas). Prisma pelo schema legível como MER e pelas migrations. Zod para validação, Argon2id para senhas e JWT para sessão, como pedem o RNF-03 e o doc 04. Docker para a infraestrutura local; GitHub Actions para CI e Pages. | `docs/05-backend-e-seguranca.md` §1 | |
| 1.3 | **Etapas e entregas previstas** | Roadmap / milestones | Sprint 0 (descoberta e protótipo) → 1 (modalidades e vagas) → 2 (torneios) → 3 (perfil do atleta) → 4 (QA e apresentação). Entregues: 27 telas, galeria com rastreabilidade (58/58 RF), CI/CD, a API com todos os módulos (66 testes) e o MER com 23 tabelas. ⚠️ Conferir com a EAP do TAP. | `docs/04-repositorio-e-processo.md` §6 e §12 | |
| 1.4 | **Riscos e mitigação** ⚠️ | Tabela (abaixo) | Usar os riscos do TAP. Se o TAP não detalhar, a tabela abaixo é uma sugestão coerente com o projeto. | TAP | |
| 1.5 | **Atividades, prazos e andamento** | Roadmap §12 do doc 04 / GitHub Projects | O que está ✅, 🔄 e ⏳. Destacar que o backend saiu de "próxima etapa" para entregue. | `docs/04` §12 | |
| 1.6 | **Modelo do banco de dados** | `docs/06-modelo-de-dados.md` (diagrama) + Prisma Studio | São 23 tabelas em 7 grupos: identidade, catálogo/inscrições, presença, torneios, conteúdo, espaços e loja (o diagrama está em 4 partes). Pontos para explicar: aluno ↔ turma é N:N resolvida por `inscricoes` (com status e protocolo); `encontros` × `presencas` é a base da frequência; `equipe_atletas` garante o RN-08 com índice único. Mostrar também as restrições no banco: índices únicos parciais (inscrição viva, destaque único) e `CHECK` de horário, estoque e placar. | `api/prisma/schema.prisma`, `docs/06` | |

**Riscos sugeridos** (substitua pelos do TAP, se houver):

| Risco | Prob. / Impacto | Mitigação |
|---|---|---|
| Atraso do backend em relação às telas | Alta / Alto | MVP focado em autenticação e inscrições (Must); demais módulos seguem com dados mockados e entram por sprint. |
| Baixa adesão de alunos e professores | Média / Alto | Validação com usuários (`docs/validacao/`), fluxo de inscrição em até 3 cliques (RNF-02), divulgação pela atlética. |
| Vazamento de dados pessoais (LGPD) | Baixa / Alto | Argon2id, tokens com hash, minimização (sem CPF em listagens), consentimento versionado, logs sem dados sensíveis. |
| Disputa de vagas / dados inconsistentes | Média / Médio | Transação com `FOR UPDATE` e índice único parcial; teste de concorrência automatizado. |
| Rotatividade da equipe / conhecimento concentrado | Média / Médio | Documentação em `docs/`, PR revisado por outro integrante, CI obrigatório. |
| Dependência de dados oficiais (horários, espaços) | Média / Médio | Cadastro de turmas pela coordenação no próprio sistema; seed só para demonstração. |

---

## Parte 2: Demonstração do sistema (~65% do tempo)

### 2.1 Autenticação (tela + método + armazenamento + segurança)

| Passo | Na tela | O que falar | Código para mostrar |
|---|---|---|---|
| 1 | `/entrar` → **Criar conta**: preencher com CPF válido e e-mail `@aluno.ifal.edu.br` | Autocadastro (RF-01.1). Só e-mail institucional. | — |
| 2 | Abrir o **Mailpit** (`localhost:8025`) → e-mail com o código | O OTP de 6 dígitos expira em 10 min e tem 5 tentativas. No banco fica só o hash. | `api/src/modules/auth/auth.service.ts` → `emitirCodigo` e `consumirCodigo` |
| 3 | `/verificar` → digitar o código → cai em `/app` | E-mail validado abre a sessão (RN-04). | — |
| 4 | Sair (ícone no rodapé da barra lateral) → entrar com a Marina | Login (RF-01.3). | `auth.service.ts` → `login` |
| 5 | **Método** | **JWT** de acesso (HS256, 15 min) mais **refresh token** opaco em cookie, com a sessão gravada na tabela `sessoes` (rotação a cada renovação). | `api/src/lib/tokens.ts`; `auth.service.ts` → `criarSessao`, `renovarSessao` |
| 6 | DevTools → Network → resposta do `/login` (`accessToken`); Application → Cookies → `ife_refresh` com **HttpOnly**, **SameSite=Strict**, **Path=/api/auth** | **Onde ficam os tokens**: o JWT só na memória do JS (`src/lib/api.ts`, variável `accessToken`), nunca no localStorage, por causa de XSS. O refresh fica num cookie httpOnly que o JS não lê. No banco ficam só os hashes (SHA-256 do refresh, Argon2id da senha). | `src/lib/api.ts` (topo do arquivo); `api/src/modules/auth/auth.controller.ts` → `opcoesCookie` |
| 7 | Prisma Studio → tabela `usuarios` (coluna `senha_hash` começando com `$argon2id$`) e `sessoes` (`token_hash`) | Senha nunca em texto. | `api/src/lib/seguranca.ts` |
| 8 | Recarregar a página (F5) e continuar logado | O token em memória some, mas o cookie restaura a sessão via `/auth/refresh`. | `src/auth/AuthContext.tsx` (`useEffect` → `renovarSessao`) |
| 9 | **Segurança** (falar com a tabela do doc 05 §5 aberta) | Rate limit de 5 tentativas de login a cada 15 min, mensagem igual para e-mail inexistente e senha errada, JWT com algoritmo fixo (recusa `alg: none`), detecção de reuso do refresh token, CORS restrito, `helmet`, validação Zod em toda rota, Prisma parametrizado (SQL injection). Opcional ao vivo: errar a senha 6 vezes e mostrar o 429. | `api/src/middlewares/limiteRequisicoes.ts`, `api/src/lib/tokens.ts` |

### 2.2 Autorização e controle de acesso

| Passo | Na tela | O que falar | Código |
|---|---|---|---|
| 1 | Logado como Marina (ALUNO), digitar `/admin` na URL | O front mostra "Acesso negado". | `src/auth/RotaProtegida.tsx` |
| 2 | Mesmo token chamando a API: `GET /api/admin/auditoria` (curl, Network ou terminal) → **403 SEM_PERMISSAO** | Quem garante é o **servidor**: o front é só experiência de uso. | `api/src/middlewares/autenticacao.ts` → `autenticar`, `autorizar` |
| 3 | Mostrar as rotas com os papéis | RBAC com três papéis (RF-01.4). Há ainda o controle por **dono** do registro (aluno só cancela a própria inscrição, prevenindo IDOR) e o cadastro sem campo `papel` (impede *mass assignment*). Só o ADMIN eleva papéis, e a troca revoga as sessões. | `api/src/modules/inscricoes/inscricoes.routes.ts`; `inscricoes.service.ts` → `cancelar`; `api/src/modules/admin/admin.service.ts` → `alterarPapel` |

### 2.3 Funcionalidade de cadastro

Duas opções. Mostre a **primeira** (obrigatória) e, se houver tempo, a segunda.

**A) Cadastro de usuário (RF-01.1):** já feito em 2.1. Agora explicar o código:

| Campo | Validação (API, Zod) | Armazenamento |
|---|---|---|
| Nome | 3–120 caracteres, nome e sobrenome | `usuarios.nome` |
| CPF | Dígito verificador (módulo 11), aceita máscara | `usuarios.cpf`, só dígitos, **único** + `CHECK` no banco |
| Matrícula/SIAPE | Só dígitos, 5–20 | `usuarios.matricula`, **única** |
| E-mail | Formato válido, `@aluno.ifal.edu.br` ou `@ifal.edu.br`, minúsculo | `usuarios.email`, **único** |
| Senha | 8–128, com letra, número e caractere especial | `usuarios.senha_hash` (**Argon2id**) |
| Aceite LGPD | Precisa ser `true` | `consentimento_em` + `consentimento_versao` |

Caminho do dado: `Entrar.tsx` (`handleSubmit`) → `src/lib/api.ts` (`authApi.cadastrar`, `POST /api/auth/cadastro` em JSON) → `auth.routes.ts` (rate limit) → `auth.controller.ts` (`cadastroSchema.parse`) → `auth.service.ts` (`cadastrar`: checa duplicidade campo a campo, gera hash, grava, registra auditoria, envia OTP) → Prisma → `usuarios`.

Mostrar ao vivo um erro por campo: CPF `111.111.111-11` e e-mail `@gmail.com` aparecem destacados.

**B) Cadastro de turma (ADMIN):** entrar como `carlos.roque@ifal.edu.br` → **Modalidades e turmas** → card **Nova turma** em Natação:
- criar "Turma D", **Sábado 09:00–10:00** → **erro de conflito de espaço** (a Turma C já usa a piscina; RF-02.4);
- trocar para **Sexta 07:00–08:00** → criada, e aparece no catálogo público na hora.

Código: `api/src/modules/modalidades/modalidades.schemas.ts` (`criarTurmaSchema`) e `modalidades.service.ts` (`criarTurma`).

### 2.4 Funcionalidade principal: inscrição em turma (cenário real)

**Cenário:** a Marina já treina Voleibol (seg/qua 17h–19h) e Atletismo (ter/qui 06h30–07h30) e quer começar Natação.

| Passo | Na tela | Regra |
|---|---|---|
| 1 | Logada como Marina: **Modalidades → Natação → Turma B** (seg/qua 18h) → aceitar regulamento → Enviar | **Bloqueado**: "Conflito de horário com Voleibol · Turma A (Segunda e quarta, 17h00 – 19h00)" (**RN-02**) |
| 2 | Escolher **Turma C** (sábado) → Enviar | **Aceita**: status *pendente*, protocolo `2026.2-NAT-xxxx`, vaga contabilizada (**RF-03.1**) |
| 3 | **Futsal** (24/24) → Entrar na fila de espera | **Fila**: posição 3 (**RN-01**) |
| 4 | **Minhas inscrições**: abas Ativas e Fila, com protocolo e posição | Acompanhamento (**RF-03.6**) |
| 5 | Sair → entrar como **Carlos (admin)** → Modalidades e turmas → Natação → card **Homologar inscrições** → homologar a da Marina | PENDENTE → **ATIVA**, registrada na auditoria. A atlética (Thomas) também pode homologar, pela API (`POST /api/inscricoes/:id/homologar`): a tela fica na área `/admin`, que é exclusiva da coordenação. |
| 6 | (Opcional, promoção da fila) Como admin, aumentar a capacidade do Futsal pela API: `PATCH /api/turmas/<id-do-futsal>` com `{"capacidade": 27}` e o token do Carlos → os 3 da fila são promovidos. A Marina recebe o e-mail no Mailpit e vê **Confirmar vaga** em Minhas inscrições. | Promoção automática com 24h para confirmar (**RN-01**). Cancelar uma inscrição que ocupa vaga dispara a mesma rotina; sair da fila não, porque não libera vaga. |

**Código a explicar** (`api/src/modules/inscricoes/`):

1. `inscricoes.routes.ts`: `POST /` com `autenticar` + `autorizar('ALUNO')`.
2. `inscricoes.controller.ts` → `solicitar`: valida `turmaId` e exige `aceiteRegulamento: true`.
3. `inscricoes.service.ts` → `solicitar`, **o coração**:
   - transação com `SELECT … FOR UPDATE` no aluno e na turma, para que dois alunos não peguem a mesma última vaga;
   - checagem de inscrição na mesma modalidade;
   - **RN-02** com `horariosConflitam` (`api/src/lib/horario.ts`): dia em comum **e** sobreposição de `[início, fim)`;
   - **RN-01**: `ocupadas < capacidade ? 'PENDENTE' : 'FILA'`;
   - log de auditoria.
4. `vagas.ts` → `promoverDaFila` e `expirarPromocoesVencidas`: fila FIFO e prazo de 24h.
5. Prova: `cd api && npm test`. Mostrar os 66 testes passando, em especial *"concorrência: dois alunos disputando a última vaga não estouram a capacidade"*.

### 2.5 Extras (se houver tempo)

Cenários prontos no seed, que mostram outras regras de negócio:

| Cenário | Quem | Passos | Regra |
|---|---|---|---|
| Desligamento por frequência | Carlos | **Chamada** → Futsal → último encontro (pendente) → marcar **Falta** para o aluno com o selo "Alertado" → Salvar | RN-07: desliga e promove o primeiro da fila (e-mail no Mailpit) |
| Torneio do início ao fim | Thomas | **Torneios** → Copa das Atléticas → Inscrições: aprovar as 2 pendentes → **Gerar chave** (5 equipes, com byes) → lançar e homologar um jogo → Configurações: publicar a chave | RF-04.3 a 04.6: o vencedor avança sozinho |
| Resultado homologado | Carlos | **Torneios** → Jogos Internos → corrigir um placar homologado sem justificativa (recusado) e depois com justificativa | RN-03: log com antes/depois na auditoria |
| Passaporte | Marina | **Passaporte** | Ouro (Copa de Vôlei), prata (Festival Aquático), frequência, conquistas e ranking calculados |
| Conflito de espaço | Thomas | **Espaços** → Quadra Coberta → reservar segunda 18h | RF-13.3: conflito com a aula de Voleibol |
| Exportação auditada | Carlos | **Relatórios** → Inscritos (CSV) → ver o log de auditoria | RF-08.3 |

---

## Checklist final da gravação

- [ ] Todos os integrantes aparecem/falam.
- [ ] Tela do computador visível (app **e** código).
- [ ] Mostrou: tela de autenticação, método (JWT + refresh), autorização (403 na API), armazenamento (memória + cookie httpOnly + hashes no banco), segurança.
- [ ] Mostrou: um cadastro funcionando, campos e validações, caminho até o banco, código.
- [ ] Mostrou: a funcionalidade principal em cenário real e o código das regras.
- [ ] Mostrou: o MER.
- [ ] Respeitou a duração máxima.
- [ ] Rodou `npm run db:reset` antes de gravar.

---

## Apontamentos: documentação × repositório

Divergências encontradas ao preparar o backend:

| Onde | Situação | Sugestão |
|---|---|---|
| `docs/01-requisitos.md` §8 | Cita `docs/rf-aluna/requisitos-extraidos.md` (entrevista da Letícia), que **não existe** no repositório. | Versionar a transcrição/resumo das entrevistas P.1 e P.2 nessa pasta, ou corrigir a referência. |
| TAP | Riscos, EAP e cronograma oficiais não estão no repositório. | Versionar o TAP em `docs/presentation/` (pasta já criada). |
| README / docs 04 (antes desta entrega) | Diziam "Backend/API ⏳ próxima etapa". | Atualizado nesta entrega. |
| Dados de demonstração | No modo integrado todas as telas usam a API. Restam como conteúdo fixo da interface só elementos institucionais (faixa de aviso do topo, links do rodapé). | — |
| Fora do escopo | Papel professor, amistosos externos (RF-04.8), link público do passaporte (RF-05.6) e upload de arquivos. | Ver `docs/06` §4. |
| Check-in na gravação | O check-in só abre de 30 min antes até o fim de um treino do dia. Para mostrar ao vivo, crie uma turma (admin) com horário agora e homologue a inscrição, ou mostre a chamada. | — |
