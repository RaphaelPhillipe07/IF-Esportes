# Hospedagem em produção (custo zero)

**Projeto:** IF Esportes · **Versão:** 1.0 · 06/12/2026

Este documento registra como o IF Esportes foi publicado na nuvem, com todos os serviços no plano gratuito, e como manter, reproduzir e diagnosticar o ambiente.

---

## 1. Endereços

| O quê | URL |
|---|---|
| **Site (oficial)** | https://if-esportes.onrender.com |
| API | https://if-esportes-api.onrender.com/api |
| Saúde da API e do banco | https://if-esportes-api.onrender.com/api/saude → `{"status":"ok","banco":"ok"}` |
| Espelho no GitHub Pages | https://raphaelphillipe07.github.io/IF-Esportes/ (também integrado à API) |

---

## 2. Arquitetura

```text
Navegador
   │
   ▼
if-esportes.onrender.com  ── Render Static Site (front, build do Vite)
   │  /api/*  → reescrita (proxy) para a API
   │  /*      → /index.html (rotas do React Router)
   ▼
if-esportes-api.onrender.com ── Render Web Service (Node 22 + Express + Prisma), região Ohio
   │                              │
   ▼                              ▼
Neon (PostgreSQL 17, Ohio)     Brevo (e-mail transacional, API HTTP)
```

Como o front e a API são servidos pela **mesma origem** (`if-esportes.onrender.com`), o cookie do refresh token é *first-party*: o login sobrevive ao recarregar a página em qualquer navegador, inclusive no Safari.

| Parte | Serviço | Plano | Observações |
|---|---|---|---|
| Front | Render · Static Site `if-esportes` | Free | Publica a `main` a cada push |
| API | Render · Web Service `if-esportes-api` | Free (512 MB, 0,1 CPU) | Região **Ohio (US East)**; "dorme" após 15 min sem uso |
| Banco | Neon · projeto `if-esportes`, banco `ifesportes` | Free (1 GB) | PostgreSQL 17, região **AWS US East 2 (Ohio)**, a mesma da API, para manter a latência baixa |
| E-mail | Brevo | Free (300 e-mails/dia) | Envio pela API HTTP (porta 443) |
| Espelho | GitHub Pages | Free | Workflow `deploy-pages.yml` |

---

## 3. Configuração dos serviços

### 3.1 API — Render Web Service `if-esportes-api`

| Campo | Valor |
|---|---|
| Repositório / branch | `RaphaelPhillipe07/IF-Esportes` · `main` |
| Root Directory | `api` |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm run db:deploy && npm start` (aplica as migrations a cada início) |
| Health Check Path | `/api/saude` |

Variáveis de ambiente (os valores secretos ficam **só** no painel do Render):

| Variável | Valor | Secreta? |
|---|---|---|
| `NODE_ENV` | `production` | não |
| `NODE_VERSION` | `22` | não |
| `DATABASE_URL` | URL do Neon, **sem** *connection pooling*, começando com `postgresql://` | **sim** |
| `JWT_SECRET` | gerado pelo botão *Generate* do Render | **sim** |
| `CORS_ORIGIN` | `https://raphaelphillipe07.github.io` (necessário só para o espelho do Pages) | não |
| `COOKIE_SAMESITE` | `none` (necessário só para o espelho do Pages; ver §5) | não |
| `BREVO_API_KEY` | chave da API do Brevo, com acesso restrito ao envio transacional | **sim** |
| `SMTP_FROM` | `IF Esportes <e-mail verificado no Brevo>` | não |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Brevo SMTP; ficam como reserva, ignorados quando `BREVO_API_KEY` existe | `SMTP_PASS` sim |

### 3.2 Front — Render Static Site `if-esportes`

| Campo | Valor |
|---|---|
| Repositório / branch | `RaphaelPhillipe07/IF-Esportes` · `main` |
| Root Directory | (vazio) |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Variáveis | `BASE_PATH=/`, `VITE_API_URL=/api`, `NODE_VERSION=22` |

Regras em **Redirects/Rewrites**, nesta ordem, ambas com a ação **Rewrite**:

| Origem | Destino |
|---|---|
| `/api/*` | `https://if-esportes-api.onrender.com/api/*` |
| `/*` | `/index.html` |

`BASE_PATH` troca a base do Vite (padrão `/IF-Esportes/`, usada pelo Pages) por `/`. Ver `vite.config.ts`.

### 3.3 Banco — Neon

- Projeto `if-esportes`, branch principal, banco `ifesportes`, PostgreSQL 17, AWS US East 2 (Ohio).
- Para copiar a URL: **Connect** → desligar **Connection pooling** → formato **Connection string**.
- Consultas e correções manuais: **SQL Editor** do Neon (a API não tem rota para excluir usuários, por causa da auditoria).

### 3.4 E-mail — Brevo

- Remetente verificado em **Senders, Domains & Dedicated IPs → Senders**.
- Chave em **SMTP & API → Chaves API e MCP**, com acesso restrito ao envio transacional.
- O plano gratuito do Render **bloqueia as portas SMTP** (25, 465 e 587, segundo o Render; na prática, a 2525 também travou). Por isso o código envia pela API HTTP do Brevo quando `BREVO_API_KEY` está definida (`api/src/lib/email.ts`). O SMTP tem limite de 10–15 s para nunca segurar o cadastro.
- Como o remetente é um e-mail gratuito (Gmail), as mensagens podem cair no spam. Para produção real, autentique um domínio próprio no Brevo (SPF/DKIM).

### 3.5 Espelho — GitHub Pages

- Workflow `.github/workflows/deploy-pages.yml`, a cada push na `main`.
- A variável de repositório `VITE_API_URL` (**Settings → Secrets and variables → Actions → Variables**) = `https://if-esportes-api.onrender.com/api` liga o espelho à API. Sem ela, o Pages volta ao **modo protótipo** (dados de `src/data/mock.ts`).

---

## 4. Como reproduzir do zero

1. **Neon:** criar o projeto (PostgreSQL 17, Ohio) e copiar a URL sem pooling.
2. **Render — API:** *New → Web Service → Public Git Repository*, com os campos e variáveis do §3.1.
3. **Dados de demonstração (uma única vez):** o seed se recusa a rodar com `NODE_ENV=production`, então roda da máquina de um integrante, apontando para o Neon. No PowerShell, em `api/`:
   ```powershell
   $env:DATABASE_URL = "<URL do Neon>"
   npm.cmd install
   npm.cmd run db:seed
   Remove-Item Env:DATABASE_URL
   ```
   > ⚠️ O seed **apaga todos os dados** antes de recriar. Nunca rode de novo depois que houver uso real.
4. **Brevo:** verificar o remetente, gerar a chave da API e adicionar `BREVO_API_KEY` e `SMTP_FROM` na API.
5. **Render — front:** *New → Static Site*, com os campos e as reescritas do §3.2.
6. **Teste de fumaça:** abrir `/api/saude`, entrar com uma conta demo, apertar F5 (a sessão deve continuar), fazer uma inscrição e um cadastro novo (o código deve chegar por e-mail).

Para testar o build do Static Site localmente antes de publicar:

```powershell
$env:BASE_PATH = "/"
$env:VITE_API_URL = "/api"
$env:API_PROXY_TARGET = "https://if-esportes-api.onrender.com"
npm.cmd run build
npm.cmd run preview      # http://localhost:4173, /api passa pelo proxy do Vite
```

---

## 5. Operação

- **Partida a frio:** a API gratuita do Render dorme após 15 min sem tráfego e o primeiro acesso leva até ~50 s. Abra o site alguns minutos antes de uma apresentação.
- **Deploy:** merge na `main` → o Render publica a API e o front, e o Actions publica o espelho no Pages.
- **Migrations:** aplicadas automaticamente no início da API (`npm run db:deploy`).
- **Contas demo:** a senha `Esportes@2026` é pública (está neste repositório). Troque-a antes de qualquer uso real.
- **Segredos:** se `DATABASE_URL`, `JWT_SECRET` ou `BREVO_API_KEY` vazarem, gere novos (Neon → *Roles → Reset password*; Render → *Generate*; Brevo → nova chave) e atualize o Render. Trocar o `JWT_SECRET` derruba as sessões abertas.
- **Espelho no Pages e Safari:** no espelho, front (`github.io`) e API (`onrender.com`) ficam em domínios diferentes e o cookie de sessão é de terceiros (`SameSite=None`). O Safari bloqueia esse cookie, então lá o login não sobrevive ao F5. Use o site oficial do Render.
- **Backup:** o Neon guarda um histórico curto para restauração no plano gratuito; ainda não há `pg_dump` agendado (ver `docs/08` R-01).

---

## 6. Problemas encontrados e soluções

| Sintoma | Causa | Solução |
|---|---|---|
| Deploy da API falha com `P1013: The provided database string is invalid` | `DATABASE_URL` colada com prefixo (`psql '…'`) ou aspas | Copiar no formato *Connection string*; o valor deve começar com `postgresql://` |
| Cadastro mostra "Não foi possível falar com o servidor" | Porta SMTP bloqueada no Render; o envio travava até estourar o tempo | `BREVO_API_KEY` (envio por HTTPS) + limites de tempo no SMTP |
| `npm` não roda no PowerShell (`execução de scripts foi desabilitada`) | Política de execução do Windows | Usar `npm.cmd` |
| `getaddrinfo ENOTFOUND if-esportes-api.onrender.com` no `npm run preview` | Falha momentânea de DNS na máquina local | Rodar de novo; se persistir, usar DNS `1.1.1.1` / `8.8.8.8` |
| SQL Editor do Neon: "Failed to connect to the database endpoint" | Instabilidade de rede local | Recarregar a página e rodar de novo |
| Login não sobrevive ao F5 no Safari (espelho do Pages) | Cookie de terceiros bloqueado | Usar https://if-esportes.onrender.com |
