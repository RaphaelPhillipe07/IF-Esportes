# Repositório, processo e qualidade

**Projeto:** IF Esportes · **Repositório:** [`RaphaelPhillipe07/IF-Esportes`](https://github.com/RaphaelPhillipe07/IF-Esportes)
**Site publicado:** [`raphaelphillipe07.github.io/IF-Esportes`](https://raphaelphillipe07.github.io/IF-Esportes/)
**Versão:** 2.0 · 28/11/2026

---

## 1. Estado atual do repositório

| Item | Situação |
|---|---|
| Repositório remoto | `origin` → `https://github.com/RaphaelPhillipe07/IF-Esportes.git` |
| Branch estável | `main` — versão estável atual; recebe o merge da `feat/entrega-03` |
| Branch publicada | `feat/entrega-02` — front/design em modo mockado; dispara o GitHub Pages |
| Branch completa | `feat/entrega-03` — backend, front integrado, apresentação, marca e dark mode; será mergeada na `main` |
| Entrega atual | 21 telas navegáveis, 8 wireframes SVG, 58 RF aprovados (58/58 com tela), tema claro/escuro e nova marca |
| CI | `.github/workflows/ci.yml` (typecheck + build + artefato) |
| Deploy | `.github/workflows/deploy-pages.yml` (push na `feat/entrega-02` → GitHub Pages) |
| Template de PR | `.github/pull_request_template.md` |

O protótipo é 100% front-end com dados de demonstração (`src/data/mock.ts`). Backend/API é a próxima etapa.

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
│  ├─ logo-mark.png               # símbolo sem wordmark
│  ├─ app-icon.svg                # ícone de app
│  └─ favicon.svg                 # favicon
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
│  ├─ screens/                     # 21 telas + Galeria + NotFound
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

Quando o backend entrar, a estrutura pode evoluir para monorepo:

```text
apps/
  web/        # React + Vite
  api/        # Node/TypeScript ou Spring Boot
packages/
  ui/         # componentes compartilhados
  config/     # ESLint, TS, Tailwind
infra/        # docker, migrations, seeds
```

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
| `main` | Versão estável atual; recebe o merge da `feat/entrega-03` |
| `feat/entrega-02` | Front/design mockado publicado no GitHub Pages |
| `feat/entrega-03` | Versão completa (backend, front integrado, apresentação, marca e dark mode); será mergeada na `main` |
| `feat/RF-03-inscricao` | Nova funcionalidade ligada a um RF |
| `fix/fila-espera-posicao` | Correção |
| `docs/requisitos-v1` | Documentação |
| `design/tela-passaporte` | Protótipo e design |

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

Quando o backend existir, acrescente ao CI:

- `npm test` (Vitest) e cobertura;
- `npx playwright test` para E2E;
- lint (ESLint) e formatação (Prettier);
- análise de segurança (CodeQL) e Dependabot.

---

## 8. Ambientes e variáveis

| Ambiente | URL |
|---|---|
| Desenvolvimento | `http://localhost:5173` |
| Preview do build | `http://localhost:4173/IF-Esportes/` |
| Produção | `https://raphaelphillipe07.github.io/IF-Esportes/` |

Crie `.env` a partir de `.env.example` (nunca commite o `.env` real):

```env
VITE_API_URL=http://localhost:3000/api
VITE_APP_ENV=development
```

No backend:

```env
DATABASE_URL=postgresql://user:password@host:5432/db
JWT_SECRET=troque-por-um-segredo-forte
SMTP_HOST=smtp.exemplo.com
SMTP_USER=no-reply@ifal.edu.br
SMTP_PASS=troque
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
| Dez | MER, backend, QA e apresentação | ⏳ |

---

## 13. Licença e créditos

- Código: **MIT** (ou outra licença aprovada pela equipe).
- Documentação e design: **CC BY-NC-SA 4.0** para uso acadêmico.
- Imagens de demonstração: Unsplash — ver [`docs/creditos-imagens.md`](./creditos-imagens.md).
- Marca IFAL: uso acadêmico; publicação oficial requer autorização institucional.

---

## 14. Próximos passos técnicos

1. Revisar as 21 telas com a equipe e a coordenação pela galeria.
2. Registrar a validação em `docs/validacao/` e aplicar os ajustes.
3. Merge de `feat/telas` na `main` para publicar a entrega no Pages.
4. Adicionar ESLint + Prettier + Vitest ao CI.
5. Modelar o MER e criar as migrations.
6. Implementar autenticação com OTP e RBAC.
7. Trocar os dados mockados por uma API real.
8. Adicionar testes E2E dos fluxos críticos e configurar backup.
