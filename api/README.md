# IF Esportes — API

API REST do IF Esportes: autenticação (cadastro, OTP, login, sessão), catálogo de modalidades e turmas, inscrições com fila de espera e conflito de horário, administração e auditoria.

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

### Contas de demonstração (senha `Esportes@2026`)

| E-mail | Papel | Para demonstrar |
|---|---|---|
| `marina.cavalcante@aluno.ifal.edu.br` | ALUNO | Já está em Voleibol A (seg/qua 17h–19h) e Atletismo A (ter/qui 06h30–07h30) |
| `thomas.pinheiro@aluno.ifal.edu.br` | ATLETICA | Homologar inscrições pendentes |
| `carlos.roque@ifal.edu.br` | ADMIN | Cadastrar turma, alterar papéis, ver auditoria |

Cenários prontos com a Marina:
- **Natação · Turma B** (seg/qua 18h–19h) → bloqueada por conflito com Voleibol (RN-02).
- **Natação · Turma A** (ter/qui 07h–08h) → bloqueada por conflito com Atletismo (RN-02).
- **Natação · Turma C** (sábado) → aceita como *pendente*, com protocolo.
- **Futsal** (24/24 vagas, 2 na fila) → entra na **fila** na 3ª posição (RN-01).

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
| POST | `/modalidades/:slug/turmas` | ADMIN | Cadastra turma: `nome, local, dias[], horaInicio, horaFim, capacidade, semestre?` |
| PATCH | `/turmas/:id` | ADMIN | `capacidade?`, `ativa?` — aumentar a capacidade promove a fila |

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
| PATCH | `/usuarios/:id/papel` | `papel` → altera o papel e revoga as sessões |
| GET | `/auditoria?limite=` | Últimos registros de auditoria |

### Testando com curl

```bash
curl -s -c cookies.txt -H 'content-type: application/json' \
  -d '{"email":"marina.cavalcante@aluno.ifal.edu.br","senha":"Esportes@2026"}' \
  http://localhost:3000/api/auth/login
# use o accessToken retornado:
curl -s -H "Authorization: Bearer <token>" http://localhost:3000/api/inscricoes/minhas
```
