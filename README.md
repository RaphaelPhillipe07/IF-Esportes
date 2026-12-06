# IF Esportes

**Plataforma de Esportes e Gestão Atlética do IFAL Campus Maceió** — projeto acadêmico do Projeto Integrador em Sistemas de Informação, com front-end em React e API em Node.js e PostgreSQL.

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white)

![Home do IF Esportes](docs/prints/home.png)

*Home em 1440 px no tema escuro: hero, destaque de torneio ao vivo e indicadores do campus.*

---

## Repositório

- **GitHub:** [RaphaelPhillipe07/IF-Esportes](https://github.com/RaphaelPhillipe07/IF-Esportes)
- **Site publicado:** [if-esportes.onrender.com](https://if-esportes.onrender.com) — versão completa, com API e banco na nuvem (Render + Neon + Brevo, custo zero). Detalhes em [`docs/10-hospedagem.md`](docs/10-hospedagem.md).
- **API:** [if-esportes-api.onrender.com/api](https://if-esportes-api.onrender.com/api/saude) · **Espelho:** [raphaelphillipe07.github.io/IF-Esportes](https://raphaelphillipe07.github.io/IF-Esportes/) (GitHub Pages, também ligado à API)
- **Branches:** `main` (estável e publicada; recebeu a `feat/entrega-03` e o deploy em nuvem), `feat/entrega-02` (front/design mockado) e `feat/backend-api` / `feat/presentation` (histórico).

Processo completo — branches, commits, PR, CI/CD, issues e qualidade — em [`docs/04-repositorio-e-processo.md`](docs/04-repositorio-e-processo.md).

---

## O que é

Uma plataforma web responsiva para centralizar modalidades, turmas, inscrições, torneios, notícias e o passaporte esportivo dos alunos do IFAL Campus Maceió. A plataforma cobre os quatro perfis do TAP:

- **Visitante** — catálogo, torneios, notícias e editais.
- **Aluno-atleta** — inscrição em turmas, frequência e passaporte esportivo.
- **Atlética** — equipes, atletas, torneios, chaves e resultados.
- **Coordenação/Admin** — modalidades, turmas, homologações, relatórios e auditoria.

---

## Status

| Entrega | Situação |
|---|---|
| 27 telas (21 do protótipo + 6 do modo integrado) | ✅ prontas |
| 8 wireframes de referência (SVG) | ✅ prontos · consultáveis na galeria |
| Galeria navegável + matriz de rastreabilidade | ✅ pronta · entrega oficial das telas |
| 58 RF aprovados mapeados em tela | ✅ 58/58 atendidos |
| Requisitos refinados | ✅ documentados |
| CI + deploy no GitHub Pages | ✅ ativos (`.github/workflows/`) |
| Publicação em nuvem (front e API no Render, banco no Neon, e-mail pelo Brevo) | ✅ [if-esportes.onrender.com](https://if-esportes.onrender.com) · [`docs/10`](docs/10-hospedagem.md) |
| Backend/API — todos os módulos (auth, inscrições, presença, torneios, passaporte, notícias, relatórios, espaços, loja) | ✅ [`api/`](api/README.md) · 73 testes |
| Front em modo integrado (todas as telas com dados reais) | ✅ com `VITE_API_URL` |
| Tema claro/escuro (toggle + persistência) | ✅ em todas as áreas |
| Nova identidade visual (assinatura horizontal) | ✅ app + apresentação |
| Modelo de dados (MER, 23 tabelas) | ✅ [`docs/06-modelo-de-dados.md`](docs/06-modelo-de-dados.md) |
| Execução local (Docker Compose: PostgreSQL + Mailpit) | ✅ ver "Como rodar" |
| Auditoria de segurança (QA de rotas, sessão e infra) | ✅ [`docs/qa/relatorio-seguranca-2026-12-03.md`](docs/qa/relatorio-seguranca-2026-12-03.md) |
| Backup agendado do banco (`pg_dump`) | ⏳ pendente (`docs/08` R-01) |

Publicado em `https://if-esportes.onrender.com` (deploy automático a cada merge na `main`), com a API em `https://if-esportes-api.onrender.com/api` e o banco PostgreSQL no Neon. O espelho `https://raphaelphillipe07.github.io/IF-Esportes/` usa a mesma API; sem a variável `VITE_API_URL` no Actions, ele volta ao modo protótipo. A API gratuita "dorme" após 15 min sem uso: o primeiro acesso pode levar ~50 s. Em desenvolvimento, `npm run dev` serve `http://localhost:5173`; o build de produção roda em `http://localhost:4173/IF-Esportes/` após `npm run build && npm run preview`. A entrega das telas fica em `/galeria`.

---

## Stack

- **React 19 + TypeScript + Vite 6**
- **Tailwind CSS 3.4** com tokens próprios
- **React Router 7**
- **Lucide React** para ícones
- **Fontes variáveis** Archivo (display) e Inter (texto), via `@fontsource-variable`

**API** (`api/`):

- **Node.js 22 + TypeScript + Express 5**
- **PostgreSQL 17 + Prisma 7** (migrations versionadas)
- **Zod** (validação), **Argon2id** (senhas), **JWT + refresh token em cookie httpOnly** (sessão)
- **Vitest + Supertest** (testes de integração), **Docker Compose** (Postgres + Mailpit)

---

## Como rodar

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`. Sem `.env`, o app roda no **modo protótipo** (dados de `src/data/mock.ts`), igual ao site publicado.

### Modo integrado (front + API)

```bash
npm run infra:up                 # PostgreSQL (porta 5433) + Mailpit (http://localhost:8025)
cd api && cp .env.example .env && npm install && npm run db:deploy && npm run db:seed && npm run dev
# em outro terminal, na raiz:
cp .env.example .env             # VITE_API_URL=/api
npm run dev
```

Todas as telas passam a usar a API: login e cadastro com OTP (o e-mail chega no Mailpit), inscrições com fila e conflito de horário, presença e chamada, passaporte e ranking, torneios e equipes, notícias, relatórios com CSV, espaços e loja. Contas de demonstração e endpoints: [`api/README.md`](api/README.md).

Para o build de produção:

```bash
npm run build
npm run preview
```

Para publicar ou reproduzir o ambiente de nuvem (Render, Neon e Brevo), siga [`docs/10-hospedagem.md`](docs/10-hospedagem.md).

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento em `http://localhost:5173` |
| `npm run build` | Typecheck + build de produção em `dist/` (com `404.html` para o Pages) |
| `npm run preview` | Serve o build em `http://localhost:4173/IF-Esportes/` |
| `npm run typecheck` | Verificação de tipos |
| `npm run slides` | Serve o deck em `http://localhost:8100/index.html` |
| `npm run infra:up` / `infra:down` | Sobe/derruba PostgreSQL e Mailpit (Docker) |
| `npm run api:dev` / `api:test` | API em modo dev / testes da API |
| `python scripts/generate-wireframes.py` | Regenera os 8 SVGs de referência dos wireframes |
---
## Telas

| # | Tela | Rota |
|---|---|---|
| 01 | Home | `/` |
| 02 | Catálogo de modalidades | `/modalidades` |
| 03 | Detalhe da modalidade | `/modalidades/natacao` |
| 04 | Solicitação de vaga | `/modalidades/natacao/inscricao` |
| 05 | Torneios | `/torneios` |
| 06 | Detalhe do torneio | `/torneios/jogos-internos-2026` |
| 07 | Notícias e editais | `/noticias` |
| 08 | Entrar / criar conta | `/entrar` |
| 09 | Verificação OTP | `/verificar` |
| 10 | Dashboard do aluno | `/app` |
| 11 | Minhas inscrições | `/app/inscricoes` |
| 12 | Passaporte esportivo | `/app/atleta` |
| 13 | Painel da atlética | `/gestao` |
| 14 | Equipes e atletas | `/gestao/equipes` |
| 15 | Gestão de torneio | `/gestao/torneios/jogos-internos-2026` |
| 16 | Painel administrativo | `/admin` |
| 17 | Modalidades e turmas | `/admin/modalidades` |
| 18 | Relatórios e auditoria | `/admin/relatorios` |
| 19 | Presença e faltas | `/app/presenca` |
| 20 | Espaços e reservas | `/admin/espacos` |
| 21 | Loja e estoque | `/gestao/loja` |
| 22 | Recuperação de senha | `/recuperar-senha` |
| 23 | Detalhe da notícia | `/noticias/:slug` |
| 24 | Torneios da gestão (+ novo torneio) | `/gestao/torneios` · `/admin/torneios` |
| 25 | Publicações (notícias e editais) | `/gestao/noticias` · `/admin/noticias` |
| 26 | Chamada | `/admin/chamada` |
| 27 | Usuários e atléticas | `/admin/usuarios` |

As telas 25 a 27 existem só no modo integrado (precisam da API).

Galeria com todas as telas: `/galeria`. Essa galeria é a **entrega oficial das telas** — cada card abre a tela real e navegável no próprio app, com badges de evidência (requisitos · entrevistas · validação) e uma **matriz de rastreabilidade interativa**, tudo alimentado pela fonte única `src/data/rastreabilidade.ts`.

---

## Documentação

- [Requisitos refinados](docs/01-requisitos.md) — RF, RNF, RN, histórias, Gherkin, matriz e roteiro de entrevistas.
- [Inspiração e design](docs/02-inspiracao-design.md) — sites para referência e decisões visuais.
- [Marca e logo](docs/03-marca-e-logo.md) — nome, posicionamento, conceito e prompts de logo.
- [Repositório e processo](docs/04-repositorio-e-processo.md) — repositório, branches, CI/CD, deploy, issues e qualidade.
- [Backend e segurança](docs/05-backend-e-seguranca.md) — arquitetura da API, autenticação (JWT + refresh), RBAC, segurança, regras de inscrição e testes.
- [Modelo de dados](docs/06-modelo-de-dados.md) — MER, entidades, restrições e evolução planejada.
- [Roteiro da apresentação](docs/07-roteiro-apresentacao.md) — roteiro do vídeo (TAP + demonstração), cenários prontos e apontamentos.
- [Deck da apresentação](docs/presentation/index.html) — slides navegáveis do TAP e da demonstração.
- [Riscos e mitigações](docs/08-riscos.md) — matriz do TAP, aderência na prática, divergências justificadas e plano de ação.
- [Roteiro do apresentador](docs/09-roteiro-apresentador.md) — runbook da gravação: ambiente, tempos, falas, demo e perguntas prováveis.
- [Hospedagem em produção](docs/10-hospedagem.md) — Render (front e API), Neon (banco) e Brevo (e-mail): endereços, configuração, reprodução e solução de problemas.
- [Auditoria de segurança](docs/qa/relatorio-seguranca-2026-12-03.md) — matriz rota × perfil, achados por severidade (OWASP) e plano de correção.
- [Validação com usuários](docs/validacao/README.md) — ficha de sessão e roteiro de testes.
- [Créditos das imagens](docs/creditos-imagens.md).

---

## Estrutura

```text
api/            # API REST (Express + Prisma) — ver api/README.md
  prisma/       # schema, migrations e seed
  src/          # config, middlewares, modules (um por domínio: auth, modalidades, inscricoes, presencas, torneios…), lib
  tests/        # Vitest + Supertest
infra/          # docker-compose (PostgreSQL + Mailpit)
src/
  auth/         # AuthProvider e RotaProtegida (modo integrado)
  components/   # UI, marca, cards, gráficos, bracket
  config/       # brand.ts
  data/         # tipos, dados de demonstração e rastreabilidade.ts
  layouts/      # público, auth e app shell
  lib/          # utilidades
  screens/      # 27 telas (*Integrado.tsx = versão com API)
  App.tsx
  index.css
  main.tsx
design/
  tokens.json
  wireframes/   # 8 SVGs de referência
docs/
  prints/       # capturas usadas na documentação
  qa/           # relatório de auditoria de segurança
  validacao/    # ficha de sessão e roteiro de testes
.github/        # CI, deploy do Pages e template de PR
public/
scripts/
```

---

## Acessibilidade e responsividade

- Layout de 360 px a 1920 px.
- Tema claro e escuro com alternância no cabeçalho, persistência em `localStorage` e respeito a `prefers-color-scheme` na primeira visita.
- Foco visível, labels, `aria-label` e navegação por teclado.
- Contraste AA e status que não dependem só de cor.
- `prefers-reduced-motion` respeitado.
- Tabelas com scroll horizontal controlado.

---

## Próximos passos

1. Revisar as 27 telas com a equipe e a coordenação pela galeria (`/galeria`).
2. Ajustar o que for apontado na validação (ver `docs/validacao/`).
3. ~~Publicar o link da galeria no TAP.~~ ✅
4. ~~Modelar o MER e iniciar o backend.~~ ✅ (`api/`, `docs/06`)
5. ~~Levar os demais módulos à API.~~ ✅ Pendências menores em `docs/06` §4 (papel professor, amistosos externos, link público do passaporte, upload de arquivos).
6. Adicionar lint e testes E2E (Playwright) no CI; os testes da API já rodam no CI.
7. ~~Publicar a API e o banco.~~ ✅ Render + Neon + Brevo, custo zero (`docs/10`). Falta homologar com a Coordenação e configurar backup agendado (`docs/08` R-01).
8. Apresentação (roteiro em `docs/07` e deck em `docs/presentation/index.html`).

---

## Licença e uso

Projeto acadêmico do IFAL Campus Maceió. Código sob licença MIT (a definir com a equipe); documentação e design sob CC BY-NC-SA 4.0. A marca IFAL é institucional e seu uso oficial requer autorização. As fotos são de demonstração (Unsplash) e devem ser substituídas por imagens autorizadas do campus.
