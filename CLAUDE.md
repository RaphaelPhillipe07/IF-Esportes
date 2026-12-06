# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

IF Esportes is an academic sports and athletics management platform for IFAL Campus Maceió. It has two parts:

- **Front end** (repo root): React 19 + TypeScript + Vite 6 + Tailwind 3.4 + React Router 7. It is deployed to Render (Static Site, https://if-esportes.onrender.com) and mirrored on GitHub Pages.
- **API** (`api/`): Node 22 + TypeScript + Express 5 + Prisma 7 + PostgreSQL 17. It is a standalone npm package with its own `package.json` and `node_modules`. It is deployed to Render (Web Service) with the database on Neon and e-mail through Brevo; see `docs/10-hospedagem.md`.

The UI, docs, identifiers and commit messages are in Brazilian Portuguese. Keep that language for any new UI text, docs, code identifiers and commits.

## Commands

Front end (repo root):

```bash
npm run dev          # http://localhost:5173; /api is proxied to localhost:3000
npm run typecheck
npm run build        # typecheck + vite build + scripts/pages-postbuild.mjs
npm run infra:up     # docker compose -f infra/docker-compose.yml up -d (Postgres :5433, Mailpit :8025)
```

API (`cd api`):

```bash
npm run dev                          # tsx watch, http://localhost:3000/api
npm run typecheck
npm test                             # migrate deploy on ifesportes_test, then Vitest + Supertest
npx vitest run tests/auth.test.ts    # one file
npx vitest run -t "concorrência"     # by test name
npm run db:migrate                   # after editing prisma/schema.prisma (also regenerates the client)
npm run db:reset                     # drop, migrate and seed (demo password: Esportes@2026)
```

The front end has no linter and no tests. CI (`.github/workflows/ci.yml`) runs typecheck and build for the front, and typecheck, tests and build for the API against a Postgres service container.

## Architecture

- **Two front-end modes** (`src/lib/api.ts`, `apiHabilitada`):
  - With `VITE_API_URL` set (`.env`), the app runs in "integrated" mode and every screen uses the API. The `/app`, `/gestao` and `/admin` route groups are wrapped in `RotaProtegida`, which checks the user's role.
  - Without it, the app runs in "prototype" mode: everything comes from `src/data/mock.ts`. Both published builds set it (Render: `/api`; Pages: the repository variable `VITE_API_URL`).
  - **Every change to an integrated screen must keep prototype mode working.**
  - Pattern: the screen file exports a wrapper `X()` that returns `<XIntegrado />` when `apiHabilitada`, else the untouched `XPrototipo` (for example `Presenca.tsx` + `PresencaIntegrada.tsx`).
  - Some screens are integrated-only (Chamada, Publicações, Usuários). Their nav items carry `integrado: true` in `AppShell` and are hidden in prototype mode.
  - Data hooks in `src/data/` (`catalogo.ts`, `torneios.ts`, `noticias.ts`, `inscricoesAluno.ts`) map API payloads into the mock types the screens already render. When a `useMemo` filters hook data, include that data in its deps.
- **Catalog merge** (`src/data/catalogo.ts`): `useModalidades()` takes the mock modalities (texts, images) and overlays the API's turmas and occupancy, matched by slug. Turmas are matched by `codigo` (for example `nat-a`), which must stay equal to the mock turma `id`. `api/prisma/seed.ts` mirrors the mock data.
- **Auth model**:
  - A short-lived HS256 JWT is held **in memory only** (`src/lib/api.ts`) and sent as `Authorization: Bearer`.
  - An opaque refresh token lives in an httpOnly `ife_refresh` cookie (`Path=/api/auth`, `SameSite=Strict`). It is stored hashed in the `sessoes` table and rotated on every `/auth/refresh`; reusing a rotated token revokes all of the user's sessions.
  - On load, `AuthProvider` calls refresh to restore the session.
- **API layering** (`api/src/modules/<domínio>/`):
  - `*.routes.ts` wires `autenticar` and `autorizar(...papeis)` (`middlewares/autenticacao.ts`). `*.controller.ts` parses the input with Zod schemas from `*.schemas.ts`. `*.service.ts` holds the business rules and throws `AppError` (`lib/erros.ts`).
  - `middlewares/erros.ts` turns `AppError` and `ZodError` into `{ erro: { codigo, mensagem, campos? } }`. The front end relies on `codigo` and on the per-field `campos`.
- **API modules** (`api/src/modules/`): auth, modalidades, inscricoes, presencas, torneios, equipes, passaporte, noticias, relatorios, espacos, loja and admin. Gestão permissions beyond the role go through `carregarAtor()` (it loads `atleticaId`); routers mounted at `/api` must apply `autenticar` per route, not with `router.use`. Dates and times use the Maceió timezone via `lib/calendario.ts`.
- **Enrollment rules** (`modules/inscricoes/`):
  - Every state change runs in a transaction that locks the turma row (`travarTurma`, `SELECT … FOR UPDATE`) and first calls `expirarPromocoesVencidas`. Anything that frees a seat must then call `promoverDaFila`.
  - Promotion emails are collected and sent only after commit.
  - `PENDENTE` and `ATIVA` occupy a seat; `FILA` waits. Occupancy and queue position are computed, never stored.
  - RN-02 (time conflict) is `lib/horario.ts` → `horariosConflitam`.
- **Prisma 7 specifics**:
  - The generated client lives in `api/src/generated/prisma` (gitignored, created on `postinstall`). Import it from `../generated/prisma/client.js`.
  - The datasource URL lives in `prisma.config.ts`, and the client needs the `@prisma/adapter-pg` adapter (`lib/prisma.ts`).
  - The API uses NodeNext ESM, so relative imports need `.js` extensions.
  - The init migration has hand-written SQL (partial unique index, CHECK constraints) that Prisma doesn't model. Keep it when adding migrations.
- **Auditing**: significant actions call `registrarLog` (`lib/auditoria.ts`). Never put passwords, tokens, OTPs or CPF in `detalhes`.
- **Traceability** (`src/data/rastreabilidade.ts`): this file is the single source of truth for `/galeria`, which is the official screen deliverable. It maps screens to RF/RN codes, interviews and validations, and mirrors `docs/01-requisitos.md` and `docs/validacao/roteiro-testes.txt`. Update it whenever a screen or requirement changes.
- **Base path**: production `base` is `BASE_PATH` or, by default, `/IF-Esportes/` (GitHub Pages); the Render build sets `BASE_PATH=/`. Reference files in `public/` through `asset()` (`src/lib/assets.ts`), never with hard-coded `/images/...`. `?capture=1` hides the floating gallery badge.
- **Docs**: `docs/05-backend-e-seguranca.md` covers the API, auth and security; `docs/06-modelo-de-dados.md` has the ER model; `docs/07-roteiro-apresentacao.md` is the presentation script. Update them when auth, schema or enrollment behaviour changes.

## Conventions (from `docs/04-repositorio-e-processo.md` and the PR template)

- Conventional Commits in Portuguese with a scope, for example `feat(inscricoes): ...`. Use branches like `feat/RF-03-...`, `fix/...`, `docs/...` or `design/...`. One intent per PR.
- PR checklist:
  - typecheck and build pass;
  - layout checked at 360 px and 1440 px;
  - contrast, focus and keyboard navigation checked;
  - gallery and docs updated when screens change.
- Accessibility is a requirement: visible focus, labels and `aria-label`, AA contrast, statuses that don't rely on colour alone, and `prefers-reduced-motion` respected.
