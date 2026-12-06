# Repositório, processo e qualidade

**Projeto:** IF Esportes · **Repositório:** [`RaphaelPhillipe07/IF-Esportes`](https://github.com/RaphaelPhillipe07/IF-Esportes)
**Site publicado:** [`if-esportes.onrender.com`](https://if-esportes.onrender.com) · espelho: [`raphaelphillipe07.github.io/IF-Esportes`](https://raphaelphillipe07.github.io/IF-Esportes/)
**Versão:** 2.1 · 06/12/2026

---

## 1. Estado atual do repositório

| Item | Situação |
|---|---|
| Repositório remoto | `origin` → `https://github.com/RaphaelPhillipe07/IF-Esportes.git` |
| Branch estável e publicada | `main` — recebeu a `feat/entrega-03` (PR #1) e o deploy em nuvem (PRs #2 e #3); cada merge publica no Render e no GitHub Pages |
| Branches históricas | `feat/entrega-02` (front/design mockado) e `feat/entrega-03` (versão completa, já mergeada) |
| Entrega atual | 27 telas navegáveis, 8 wireframes SVG, 58 RF aprovados (58/58 com tela), API REST com todos os módulos (73 testes) e front integrado |
| CI | `.github/workflows/ci.yml` (front: typecheck + build + artefato · API: typecheck + testes com PostgreSQL + build) |
| Deploy | Render (front: Static Site; API: Web Service) a cada push na `main`; `.github/workflows/deploy-pages.yml` publica o espelho no GitHub Pages. Ver [`10-hospedagem.md`](10-hospedagem.md) |
| Template de PR | `.github/pull_request_template.md` |

O front funciona em dois modos: **protótipo** (dados de `src/data/mock.ts`, sem `VITE_API_URL`) e **integrado** (com `VITE_API_URL`, consumindo a API de `api/`). O site publicado roda no modo integrado. Detalhes em [`05-backend-e-seguranca.md`](05-backend-e-seguranca.md).

---

## 2. Estrutura do repositório

```text
IF-Esportes/
├─ .github/
│  ├─ workflows/
│  │  ├─ ci.yml                    # typecheck + build + artefato
│  │  └─ deploy-pages.yml          # deploy no GitHub Pages (push na main)
│  └─ pull_request_template.md
├─ design/
│  ├─ tokens.json                  # tokens de design usados pelo app
│  └─ wireframes/                  # 8 SVGs de referência exibidos na galeria
├─ docs/
│  ├─ 01-requisitos.md             # RF, RNF, RN, histórias, Gherkin, matriz
│  ├─ 02-inspiracao-design.md      # referências e decisões visuais
│  ├─ 03-marca-e-logo.md           # nome, posicionamento e logo
│  ├─ 04-repositorio-e-processo.md # este documento
│  ├─ creditos-imagens.md
│  ├─ prints/                      # capturas usadas na documentação (README)
│  └─ validacao/                   # ficha de sessão + roteiro de testes
├─ public/
│  ├─ images/                      # fotos de demonstração
│  ├─ wireframes/                  # cópia dos SVGs servida pelo preview
│  ├─ logo-if-esportes.svg        # assinatura clara
│  ├─ logo-if-esportes-dark.svg   # assinatura para fundo escuro
│  ├─ app-icon.svg                # ícone de app
│  ├─ favicon.svg                 # favicon
│  └─ logo-mark.png               # símbolo recortado, sem wordmark
├─ scripts/
│  ├─ generate-wireframes.py       # regenera os 8 SVGs de referência
│  └─ pages-postbuild.mjs          # gera dist/404.html e dist/.nojekyll
├─ src/
│  ├─ components/                  # UI, marca, cards, gráficos, bracket
│  ├─ config/brand.ts              # nome, tagline e instituição
│  ├─ data/
│  │  ├─ mock.ts                   # dados de demonstração
│  │  ├─ types.ts
│  │  └─ rastreabilidade.ts        # fonte única: telas ↔ RF/RN ↔ entrevistas ↔ validação
│  ├─ layouts/                     # público, autenticação e app shell
│  ├─ lib/                         # utilitários (cn, percentuais, assets)
│  ├─ screens/                     # 27 telas + Galeria + NotFound
│  ├─ App.tsx
│  ├─ index.css
│  └─ main.tsx
├─ .env.example
├─ index.html
├─ package.json
├─ tailwind.config.js
├─ tsconfig.json
├─ vite.config.ts
└─ README.md
```

Com o backend, entraram duas pastas na raiz (o front continua na raiz para não alterar o deploy do Pages):

```text
├─ api/                            # API REST — Node/TypeScript, Express, Prisma (ver api/README.md)
│  ├─ prisma/                      # schema.prisma, migrations/ e seed.ts
│  ├─ src/                         # config, middlewares, modules/<domínio>, lib
│  └─ tests/                       # Vitest + Supertest
└─ infra/
   ├─ docker-compose.yml           # PostgreSQL 17 (porta 5433) + Mailpit (SMTP de testes)
   └─ postgres/init.sql            # cria o banco de testes
```

Se o projeto crescer, a evolução natural continua sendo o monorepo (`apps/web`, `apps/api`, `packages/`).

---

## 3. Clonando e rodando

```bash
git clone https://github.com/RaphaelPhillipe07/IF-Esportes.git
cd IF-Esportes
npm ci
npm run dev      # http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento em `http://localhost:5173` |
| `npm run build` | Typecheck + build de produção em `dist/` + `404.html`/`.nojekyll` |
| `npm run preview` | Serve o build em `http://localhost:4173/IF-Esportes/` |
| `npm run typecheck` | Verificação de tipos (`tsc --noEmit`) |
| `python scripts/generate-wireframes.py` | Regenera os 8 SVGs de referência |

---

## 4. Branches e commits

| Branch | Estado / uso |
|---|---|
| `main` | Versão estável completa; recebe o merge da `feat/entrega-03` |
| `feat/entrega-02` | Front/design mockado publicado no GitHub Pages |
| `feat/entrega-03` | Branch completa: API, front integrado, apresentação, nova marca e dark mode; entra na `main` por Pull Request |
| `feat/backend-api` | Histórico do backend: API, modelo de dados e front integrado |
| `feat/presentation` | Histórico do front + apresentação + nova marca |
| `feat/RF-03-inscricao` | Exemplo de nome: nova funcionalidade ligada a um RF |
| `fix/fila-espera-posicao` | Exemplo de nome: correção |
| `docs/requisitos-v1` | Exemplo de nome: documentação |
| `design/tela-passaporte` | Exemplo de nome: protótipo e design |

**Conventional Commits:**

```text
feat(inscricoes): adiciona validação de conflito de horário
fix(auth): corrige expiração do código OTP
docs(requisitos): refina critérios de aceitação do RF-03
style(ui): ajusta contraste do botão secundário
refactor(api): extrai serviço de capacidade de turma
test(torneios): cobre homologação de resultado
chore(ci): adiciona build de produção
```

**Regras:**

- Um PR = uma intenção. Evite misturar refatoração, feature e formatação.
- Commits pequenos e com mensagem no imperativo.
- Sempre rebase/merge com `main` antes de abrir o PR.
- Nunca commitar `.env`, senhas, tokens ou dados reais de alunos.
- Mudou tela ou requisito? Atualize `src/data/rastreabilidade.ts` e a galeria.

---

## 5. Template de PR

Arquivo: `.github/pull_request_template.md`.

```markdown
## O que muda

- ...

## Requisitos atendidos

- RF-..., RN-...

## Como testar

1. `npm install`
2. `npm run dev`
3. Acessar a rota...

## Checklist

- [ ] `npm run typecheck` e `npm run build` passam
- [ ] Testei em 360 px e 1440 px
- [ ] Contraste, foco e navegação por teclado conferidos
- [ ] Atualizei documentação e galeria de telas, se necessário
- [ ] Não incluí dados pessoais, segredos ou `.env`
- [ ] O PR tem uma única intenção e está ligado a uma issue
```

---

## 6. Issues, labels e milestones

**Labels sugeridas:**

`tipo: feat`, `tipo: fix`, `tipo: docs`, `tipo: design`, `tipo: teste`, `area: auth`, `area: modalidades`, `area: torneios`, `area: perfil`, `area: admin`, `prioridade: alta`, `prioridade: média`, `prioridade: baixa`, `status: bloqueado`, `bom primeira-issue`.

**Milestones:**

- `Sprint 0 — Descoberta e protótipo` (set/out)
- `Sprint 1 — Modalidades e vagas` (out)
- `Sprint 2 — Torneios e tabelas` (nov)
- `Sprint 3 — Perfil do atleta` (nov)
- `Sprint 4 — QA, homologação e apresentação` (dez)

**GitHub Projects (Kanban):** `Backlog → To Do → In Progress → Review → Done`. Cada card deve citar o RF/RN e a tela correspondente.

---

## 7. CI/CD

### Integração contínua — `.github/workflows/ci.yml`

Dispara em push para `main`/`develop` e em pull requests:

1. `npm ci`
2. `npm run typecheck`
3. `npm run build`
4. publica `dist/` como artefato (retenção de 7 dias)

### Deploy — `.github/workflows/deploy-pages.yml`

Dispara em push para `main` e por `workflow_dispatch`:

1. `npm ci`
2. `npm run build` (com `base: '/IF-Esportes/'`)
3. `actions/configure-pages`
4. `actions/upload-pages-artifact` (`dist/`)
5. `actions/deploy-pages`

O `npm run build` roda `scripts/pages-postbuild.mjs`, que gera `dist/404.html` (fallback das rotas do React Router) e `dist/.nojekyll`.

**Configuração no GitHub:**

1. **Settings → Pages → Source:** *GitHub Actions*.
2. **Settings → Branches:** proteja `main` exigindo PR + status check do CI.
3. Se o repositório mudar de nome, ajuste `PAGES_BASE` em `vite.config.ts`.
4. **Settings → Secrets and variables → Actions → Variables:** `VITE_API_URL` = `https://if-esportes-api.onrender.com/api` liga o Pages à API. Sem ela, o build sai no modo protótipo.

### Deploy no Render

O Render acompanha a `main` e publica sozinho: o Static Site `if-esportes` (build com `BASE_PATH=/` e `VITE_API_URL=/api`) e o Web Service `if-esportes-api` (pasta `api/`, migrations no início). Configuração completa em [`10-hospedagem.md`](10-hospedagem.md).

### API — job `api` em `.github/workflows/ci.yml`

Sobe um PostgreSQL 17 como *service container* e, em `api/`:

1. `npm ci` (gera o Prisma Client no `postinstall`)
2. `npm run typecheck`
3. `npm test` (aplica as migrations no banco de teste e roda Vitest + Supertest)
4. `npm run build`

Próximos acréscimos ao CI:

- relatório de cobertura;
- `npx playwright test` para E2E;
- lint (ESLint) e formatação (Prettier);
- análise de segurança (CodeQL) e Dependabot.

---

## 8. Ambientes e variáveis

| Ambiente | URL |
|---|---|
| Desenvolvimento | `http://localhost:5173` |
| API (dev) | `http://localhost:3000/api` (o Vite faz proxy de `/api`) |
| E-mails de dev (Mailpit) | `http://localhost:8025` |
| Preview do build | `http://localhost:4173/IF-Esportes/` (ou `http://localhost:4173` com `BASE_PATH=/`) |
| Produção (site) | `https://if-esportes.onrender.com` (Render Static Site, modo integrado) |
| Produção (API) | `https://if-esportes-api.onrender.com/api` (Render Web Service + Neon) |
| Espelho | `https://raphaelphillipe07.github.io/IF-Esportes/` (GitHub Pages, ligado à mesma API) |

Crie `.env` a partir de `.env.example` (nunca commite o `.env` real):

```env
VITE_API_URL=/api          # vazio/ausente = modo protótipo
VITE_APP_ENV=development
```

No backend (`api/.env`, a partir de `api/.env.example`):

```env
DATABASE_URL=postgresql://ifesportes:ifesportes@localhost:5433/ifesportes
DATABASE_URL_TEST=postgresql://ifesportes:ifesportes@localhost:5433/ifesportes_test
JWT_SECRET=troque-por-um-segredo-forte-com-pelo-menos-32-caracteres
ACCESS_TOKEN_MINUTOS=15
REFRESH_TOKEN_DIAS=7
CORS_ORIGIN=http://localhost:5173
SMTP_HOST=localhost        # Mailpit; vazio = OTP impresso no console
SMTP_PORT=1025
```

---

## 9. Processo de entrega das telas

A entrega das telas é feita **dentro do próprio app**, na rota `/galeria`:

- **Fonte única:** `src/data/rastreabilidade.ts` liga cada tela aos requisitos (RF/RN), às entrevistas que a informaram e às tarefas de validação que a cobrem.
- **Card de tela:** abre a tela real e navegável e exibe as evidências (requisitos, entrevistas, validações).
- **Matriz de rastreabilidade:** clique em um RF e a página rola até o card da tela correspondente, destacando as telas que o atendem.
- **Wireframes:** os 8 SVGs de `public/wireframes/` são exibidos na própria galeria.
- **Prints para documentação:** ficam em `docs/prints/` (o `README` usa `docs/prints/home.png`).

Regra prática: toda alteração de tela ou de requisito passa por `rastreabilidade.ts` no mesmo PR.

---

## 10. Testes e qualidade

| Camada | Ferramenta sugerida | O que cobrir |
|---|---|---|
| Regras de negócio | Vitest (ou JUnit, se Java) | Capacidade, fila, conflito, unicidade, homologação |
| Componentes | Testing Library | Formulários, estados, acessibilidade |
| E2E | Playwright | Inscrição, login/OTP, torneio, relatório |
| API | Supertest / Postman | Contratos, erros, permissões |
| Carga | k6 | Consultas < 2 s e pico de inscrições |
| Acessibilidade | axe-core | Contraste, labels, foco |

**Meta inicial:** 70% de cobertura nas regras de negócio e 100% dos fluxos críticos em E2E.

**Definition of Done:**

- [ ] Requisito e critério de aceitação atendidos.
- [ ] `npm run typecheck` e `npm run build` passando.
- [ ] Responsivo em 360 px e 1440 px.
- [ ] Acessibilidade básica conferida.
- [ ] Documentação e galeria de telas atualizadas.
- [ ] PR revisado por outro integrante.
- [ ] Sem dados reais ou segredos no commit.

---

## 11. Segurança e LGPD

- Senhas com Argon2id ou BCrypt; nunca armazenar texto puro.
- JWT com expiração curta e refresh token; rotas administrativas protegidas por papel.
- Validação e sanitização no backend; nunca confiar apenas no frontend.
- Rate limit em login, OTP e recuperação de senha.
- HTTPS obrigatório em produção.
- Dados pessoais mínimos; relatórios públicos agregados/anonimizados.
- Logs sem CPF, e-mail completo ou senha.
- Backup criptografado e restore testado.
- Política de privacidade e termo de uso acessíveis.

---

## 12. Roadmap 2026.2

| Período | Entrega | Situação |
|---|---|---|
| Set | TAP, escopo, requisitos iniciais | ✅ |
| Out | Protótipo e wireframes; repositório; CI | ✅ |
| Out–Nov | 21 telas de alta fidelidade + galeria com rastreabilidade | ✅ |
| Nov | Deploy no GitHub Pages | ✅ |
| Nov–Dez | VALIDAÇÃO dos fluxos e ajustes apontados | 🔄 |
| Nov | MER e backend completo (todos os módulos) + front integrado | ✅ |
| Dez | Publicação em nuvem com custo zero (Render + Neon + Brevo) | ✅ |
| Dez | QA e apresentação | ⏳ |

---

## 13. Licença e créditos

- Código: **MIT** (ou outra licença aprovada pela equipe).
- Documentação e design: **CC BY-NC-SA 4.0** para uso acadêmico.
- Imagens de demonstração: Unsplash — ver [`docs/creditos-imagens.md`](./creditos-imagens.md).
- Marca IFAL: uso acadêmico; publicação oficial requer autorização institucional.

---

## 14. Próximos passos técnicos

1. Revisar as 27 telas com a equipe e a coordenação pela galeria.
2. Registrar a validação em `docs/validacao/` e aplicar os ajustes.
3. ~~Merge de `feat/entrega-03` na `main` por Pull Request, após revisão e CI verde.~~ ✅ (PR #1)
4. Adicionar ESLint + Prettier ao CI e testes no front; os testes da API (Vitest + Supertest) já rodam no CI.
5. ~~Modelar o MER e criar as migrations.~~ ✅ (`api/prisma`, `docs/06`)
6. ~~Implementar autenticação com OTP e RBAC.~~ ✅ (`docs/05`)
7. ~~Trocar os dados mockados por uma API real.~~ ✅ (modo integrado com `VITE_API_URL`)
8. Adicionar testes E2E dos fluxos críticos e configurar backup.
9. ~~Publicar a API e o banco.~~ ✅ (`docs/10-hospedagem.md`)
