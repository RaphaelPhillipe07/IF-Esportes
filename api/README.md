# IF Esportes — API

API REST do IF Esportes, com estes módulos:
- autenticação: cadastro, OTP, login, sessão e recuperação de senha;
- catálogo de modalidades e turmas;
- inscrições com fila de espera e conflito de horário;
- presença e frequência (RN-07);
- atléticas, equipes e torneios;
- passaporte e ranking;
- notícias e editais;
- relatórios com exportação CSV;
- espaços e reservas;
- loja da atlética;
- administração e auditoria.

**Node.js 22+ · TypeScript · Express 5 · PostgreSQL 17 · Prisma 7 · Zod · Argon2id · JWT · Vitest + Supertest**

Arquitetura, decisões e segurança: [`docs/05-backend-e-seguranca.md`](../docs/05-backend-e-seguranca.md). MER: [`docs/06-modelo-de-dados.md`](../docs/06-modelo-de-dados.md).

---

## Como rodar

Pré-requisitos: Node.js 22+ e Docker.

```bash
# 1. Banco (PostgreSQL na porta 5433) e Mailpit (SMTP de testes) — na raiz do repositório
docker compose -f infra/docker-compose.yml up -d

# 2. API
cd api
cp .env.example .env          # ajuste JWT_SECRET
npm install                   # também gera o Prisma Client
npm run db:deploy             # aplica as migrations
npm run db:seed               # dados de demonstração
npm run dev                   # http://localhost:3000/api

# 3. Front em modo integrado — em outro terminal, na raiz
cp .env.example .env          # VITE_API_URL=/api
npm run dev                   # http://localhost:5173 (proxy /api → :3000)
```

E-mails com o código OTP: **http://localhost:8025** (Mailpit).

### Produção

A API está publicada em **https://if-esportes-api.onrender.com/api** (Render, com banco no Neon). Configuração, variáveis (`COOKIE_SAMESITE`, `BREVO_API_KEY` etc.) e passo a passo em [`docs/10-hospedagem.md`](../docs/10-hospedagem.md). O seed apaga tudo antes de recriar: **não rode `db:seed` contra o banco de produção** depois que houver uso real.

### Contas de demonstração (senha `Esportes@2026`)

| E-mail | Papel | Para demonstrar |
|---|---|---|
| `marina.cavalcante@aluno.ifal.edu.br` | ALUNO | Já está em Voleibol A (seg/qua 17h–19h) e Atletismo A (ter/qui 06h30–07h30) |
| `thomas.pinheiro@aluno.ifal.edu.br` | ATLETICA | Atlética Águia: equipes, Copa das Atléticas (organizadora), loja, publicações, reservas, homologar inscrições |
| `carlos.roque@ifal.edu.br` | ADMIN | Turmas, chamada, usuários e atléticas, relatórios e CSV, auditoria, editais e destaque, espaços |

Cenários prontos com a Marina:
- **Natação · Turma B** (seg/qua 18h–19h) → bloqueada por conflito com Voleibol (RN-02).
- **Natação · Turma A** (ter/qui 07h–08h) → bloqueada por conflito com Atletismo (RN-02).
- **Natação · Turma C** (sábado) → aceita como *pendente*, com protocolo.
- **Futsal** (24/24 vagas, 2 na fila) → entra na **fila** na 3ª posição (RN-01).
- **Passaporte** → campeã da Copa de Vôlei (ouro) e 2º lugar no Festival Aquático (prata), frequência de 90%.
- **Torneio de Natação** (aberto) → inscrição individual pela página do torneio.

Outros cenários:
- **Chamada (Carlos)** → Futsal, último encontro (pendente): marcar falta para o aluno com "Alertado" → desligado por frequência (RN-07) e o primeiro da fila é promovido.
- **Copa das Atléticas (Thomas)** → aprovar as 2 equipes pendentes, gerar a chave (5 equipes, com byes), homologar um jogo e publicar a chave.
- **Jogos Internos** → chave pública com a 2ª semifinal em andamento; corrigir um resultado homologado exige justificativa (RN-03).
- **Espaços** → reservar a Quadra Coberta às segundas 18h é recusado (aula de Voleibol 17h–19h).

---

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | API com recarga automática (tsx watch) |
| `npm run typecheck` | Verificação de tipos |
| `npm test` | Migrations no banco `ifesportes_test` + todos os testes |
| `npx vitest run tests/auth.test.ts` | Um arquivo de teste |
| `npx vitest run -t "concorrência"` | Testes pelo nome |
| `npm run build` / `npm start` | Compila para `dist/` e executa |
| `npm run db:migrate` | Cria/aplica migration a partir do `schema.prisma` (dev) |
| `npm run db:deploy` | Aplica migrations pendentes |
| `npm run db:seed` | Apaga e recria os dados de demonstração |
| `npm run db:reset` | Recria o banco do zero (migrations + seed) |
| `npm run db:studio` | Prisma Studio — navegar nas tabelas |

---

## Endpoints

Base: `/api`. Erros sempre no formato `{ "erro": { "codigo", "mensagem", "campos?" } }`.

### Autenticação — `/api/auth`

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| POST | `/cadastro` | público · rate limit | Cria conta ALUNO e envia OTP. Corpo: `nome, cpf, matricula, email, senha, aceiteLgpd` |
| POST | `/verificar-email` | público · rate limit | `email, codigo` → confirma e-mail e abre sessão |
| POST | `/reenviar-codigo` | público · rate limit | Novo OTP (intervalo mínimo de 60 s) |
| POST | `/login` | público · 5 tentativas/15 min | `email, senha` → `{ accessToken, usuario }` + cookie `ife_refresh` |
| POST | `/refresh` | cookie | Novo access token com rotação do refresh token |
| POST | `/logout` | cookie | Revoga a sessão |
| POST | `/esqueci-senha` | público · rate limit | Envia OTP de recuperação |
| POST | `/redefinir-senha` | público · rate limit | `email, codigo, novaSenha` → troca a senha e revoga as sessões |
| GET | `/eu` | autenticado | Usuário logado |

### Catálogo e turmas

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/modalidades` | público | Modalidades com turmas e vagas em tempo real |
| GET | `/modalidades/:slug` | público | Detalhe |
| POST | `/modalidades` | ADMIN | Cadastra modalidade: `nome, categoria, descricao, local, instrutor` (slug gerado do nome) |
| PATCH | `/modalidades/:slug` | ADMIN | `inscricoesAbertas?`, `ativa?` — fechada, novas inscrições recebem 409 `INSCRICOES_ENCERRADAS` e a situação vira `encerrada` |
| POST | `/modalidades/:slug/turmas` | ADMIN | Cadastra turma: `nome, local, dias[], horaInicio, horaFim, capacidade, semestre?` |
| PATCH | `/turmas/:id` | ADMIN | Edita `nome?, local?, dias?, horaInicio?, horaFim?, capacidade?, ativa?` (o código não muda). Valida conflito de espaço e vagas ≥ ocupadas; aumentar a capacidade promove a fila |

### Inscrições — `/api/inscricoes`

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| POST | `/` | ALUNO | `turmaId, aceiteRegulamento: true` → PENDENTE ou FILA |
| GET | `/minhas` | ALUNO | Inscrições do aluno (com posição na fila) |
| POST | `/:id/confirmar` | ALUNO (dono) | Confirma a vaga recebida da fila (prazo de 24h) |
| POST | `/:id/cancelar` | ALUNO (dono) ou ADMIN | `motivo?` → libera a vaga e promove a fila |
| GET | `/?status=&turmaId=` | ATLETICA, ADMIN | Lista para gestão |
| POST | `/:id/homologar` | ATLETICA, ADMIN | PENDENTE → ATIVA |

### Administração — `/api/admin` (ADMIN)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/usuarios?busca=` | Lista usuários |
| PATCH | `/usuarios/:id/papel` | `papel`, `atleticaId?` (obrigatório para ATLETICA) → altera o papel e revoga as sessões |
| GET / POST | `/atleticas` | Lista / cria atlética (RN-05) |
| GET | `/auditoria?limite=` | Últimos registros de auditoria |

### Presença — `/api`

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/presencas/minhas` | ALUNO | Frequência por turma, histórico e situação do check-in de hoje |
| POST | `/presencas/checkin` | ALUNO | `turmaId` → presença no treino de hoje (30 min antes até o fim) |
| POST | `/presencas/:id/justificar` | ALUNO (dono) | `justificativa, anexoUrl?` → falta vira justificada |
| GET | `/turmas/:id/chamada?data=` | ADMIN | Lista de chamada do encontro |
| PUT | `/turmas/:id/chamada` | ADMIN | `data, registros[{usuarioId, status}]` → aplica o RN-07 |

### Torneios e equipes

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/api/torneios` | público | Lista com status, equipes, jogos e atletas |
| GET | `/api/torneios/:slug` | público (+ organização) | Chave, classificação, participantes; a chave só aparece publicada |
| POST / PATCH | `/api/torneios[/:slug]` | ATLETICA, ADMIN | Cria / edita (inscrições abertas, chave publicada…) |
| POST | `/api/torneios/:slug/equipes` | ATLETICA (própria), ADMIN | Inscreve equipe (8 a 14 atletas) |
| POST | `/api/torneios/:slug/equipes/:id/decidir` | organização | `aprovar` → aprova/recusa |
| POST | `/api/torneios/:slug/chave` | organização | Gera a chave |
| PATCH | `/api/partidas/:id` | organização | `placarA, placarB, status, justificativa?` (obrigatória se já homologada) |
| POST | `/api/torneios/:slug/participar` | ALUNO | Inscrição em torneio individual |
| PATCH | `/api/torneios/:slug/participantes/:id` | organização | `colocacao, resultado` |
| GET / POST | `/api/equipes` | ATLETICA, ADMIN | Equipes da atlética (com elenco e frequência) / cria equipe |
| POST / DELETE | `/api/equipes/:id/atletas[/:usuarioId]` | ATLETICA (própria), ADMIN | Vincula por matrícula (RN-08) / remove |

### Passaporte, notícias, relatórios, espaços e loja

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/api/passaporte` | ALUNO | Histórico, medalhas, estatísticas, conquistas, frequência |
| GET | `/api/ranking?mes=AAAA-MM` | autenticado | Ranking mensal (10 pontos por treino) |
| GET | `/api/noticias?categoria=&busca=` | público | Publicações |
| GET | `/api/noticias/:slug` | público (rascunho: autor/ADMIN) | Detalhe com anexos |
| GET | `/api/noticias/gestao` | ATLETICA, ADMIN | Publicações próprias (ADMIN: todas) |
| POST / PATCH | `/api/noticias[/:slug]` | ATLETICA, ADMIN | Cria / edita, `publicar`, `destaque` (só ADMIN), anexos |
| GET | `/api/relatorios/painel?semestre=` | ADMIN | Indicadores e gráficos do semestre |
| GET | `/api/relatorios/inscritos`, `/fila` | ADMIN | Listas filtráveis; `?anonimizar=true` mascara nome/matrícula |
| GET | `/api/relatorios/exportar/:tipo` | ADMIN | CSV de `inscritos`, `fila`, `ocupacao` ou `auditoria` (auditado); `?anonimizar=true` em inscritos/fila |
| GET / POST | `/api/espacos` | ATLETICA, ADMIN (cadastro só ADMIN) | Espaços com situação agora |
| GET | `/api/espacos/:id/agenda?semana=` | ATLETICA, ADMIN | Grade semanal |
| POST | `/api/espacos/:id/reservas` | ATLETICA, ADMIN | Reserva sem conflito |
| POST | `/api/espacos/reservas/:id/cancelar` | dono, ADMIN | Cancela reserva |
| GET | `/api/loja` | ATLETICA, ADMIN | Produtos, encomendas e materiais |
| POST / PATCH | `/api/loja/produtos[/:id]` | ATLETICA (própria), ADMIN | Cria item / preço, mínimo, `movimento` de estoque |
| POST / PATCH | `/api/loja/encomendas[/:id]` | ATLETICA (própria), ADMIN | Cria / avança status |
| POST | `/api/loja/materiais`, `/:id/emprestar`, `/:id/devolver` | ATLETICA (própria), ADMIN | Materiais |
| GET | `/api/saude` | público | API e banco |

### Testando com curl

```bash
curl -s -c cookies.txt -H 'content-type: application/json' \
  -d '{"email":"marina.cavalcante@aluno.ifal.edu.br","senha":"Esportes@2026"}' \
  http://localhost:3000/api/auth/login
# use o accessToken retornado:
curl -s -H "Authorization: Bearer <token>" http://localhost:3000/api/inscricoes/minhas
```
