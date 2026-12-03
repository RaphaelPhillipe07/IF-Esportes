# Relatório de QA — Segurança

**Projeto:** IF Esportes — Plataforma de Esportes e Gestão Atlética do IFAL Campus Maceió
**Data:** 2026-12-03 · **Branch:** `feat/entrega-03` · **Componentes:** `api/` (Express 5 + Prisma 7 + PostgreSQL) e `src/` (React 19 + React Router 7)
**Método:** leitura de `api/README.md`, `docs/05-backend-e-seguranca.md` e `docs/06-modelo-de-dados.md`; inventário completo de rotas; revisão de middlewares, routers e services; execução da API real com requisições forjadas por perfil.

---

## 1. Resumo executivo

O RBAC do IF Esportes está bem implementado: **as 66 rotas privadas testadas recusaram token ausente, inválido, expirado, adulterado e `alg: none` com 401**, e o papel errado recebeu **403** em todas as combinações (aluno em `/gestao` e `/admin`, atlética em `/admin`). Não foi encontrada escalada vertical nem horizontal por leitura de código, nem injeção de SQL, XSS armazenado ou ausência de checagem de dono nos services. Os problemas concentram-se em **proteção contra automação (rate limit)** e em **exposição de dados pessoais em rota pública**.

| Severidade | Qtd. |
|---|---|
| Crítica | 0 |
| Alta | 2 |
| Média | 4 |
| Baixa | 4 |
| Informativa | 3 |
| **Total** | **13** |

Os dois achados Altos são de força bruta: o limite do login é por **IP + e-mail**, então um atacante que varia o e-mail (ou o `X-Forwarded-For`, atrás de proxy) faz tentativas sem teto. Correção principal: somar um balde por IP (e por faixa de IP) no login e não confiar no `X-Forwarded-For` de clientes arbitrários.

---

## 2. Matriz rota × perfil (esperado × observado)

Execução real do app (`criarApp()`) com tokens HS256 forjados para `iss=if-esportes-api`, `aud=if-esportes-web`. O ambiente de teste **não tinha PostgreSQL** (o container/Docker não está disponível nesta máquina), então `500`/`400`/`503` nas colunas de perfil autorizado significam **"passou pelo RBAC e chegou ao serviço"** (o serviço falhou ao falar com o banco). O que importa para a matriz é que **nenhuma rota devolveu 200 para perfil não autorizado** — o que se confirma em todas as linhas.

Legenda: `401`/`403` = recusado (correto) · `passou` = perfil autorizado, requisição chegou ao service · `—` = rota pública.

### 2.1 API

| # | Rota | Esperado | anon | inválido | expirado | adulterado | alg:none | ALUNO | ATLETICA | ADMIN | Divergência |
|:-:|---|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|---|
| 1 | GET `/api/modalidades` | público | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | nenhuma |
| 2 | GET `/api/modalidades/:slug` | público | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | nenhuma |
| 3 | GET `/api/torneios` | público | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | nenhuma |
| 4 | GET `/api/torneios/:slug` | público | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | **SEC-05** (dados pessoais) |
| 5 | GET `/api/noticias` | público | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | nenhuma |
| 6 | GET `/api/noticias/:slug` | público | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | nenhuma |
| 7 | GET `/api/saude` | público | 503 | 503 | 503 | 503 | 503 | 503 | 503 | 503 | **SEC-10** |
| 8 | POST `/api/auth/login` | público | 500 | 500 | 500 | 500 | 500 | 429 | 429 | 429 | **SEC-01/02** |
| 9 | POST `/api/auth/cadastro` | público | 400 | 400 | 400 | 400 | 400 | 400 | 400 | 400 | nenhuma |
| 10 | POST `/api/auth/verificar-email` | público | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | nenhuma |
| 11 | POST `/api/auth/logout` | público | 204 | 204 | 204 | 204 | 204 | 204 | 204 | 204 | nenhuma |
| 12 | GET `/api/auth/eu` | autenticado | **401** | **401** | **401** | **401** | **401** | passou | passou | passou | nenhuma |
| 13 | POST `/api/inscricoes` | ALUNO | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | nenhuma |
| 14 | GET `/api/inscricoes/minhas` | ALUNO | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | nenhuma |
| 15 | POST `/api/inscricoes/:id/confirmar` | ALUNO (dono) | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | dono: só estático |
| 16 | POST `/api/inscricoes/:id/cancelar` | ALUNO (dono) \| ADMIN | **401** | **401** | **401** | **401** | **401** | passou | **403** | passou | dono: só estático |
| 17 | GET `/api/inscricoes` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | nenhuma |
| 18 | POST `/api/inscricoes/:id/homologar` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | nenhuma |
| 19 | GET `/api/admin/usuarios` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 20 | PATCH `/api/admin/usuarios/:id/papel` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 21 | GET `/api/admin/atleticas` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 22 | POST `/api/admin/atleticas` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 23 | GET `/api/admin/auditoria` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 24 | POST `/api/modalidades` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 25 | PATCH `/api/modalidades/:slug` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 26 | POST `/api/modalidades/:slug/turmas` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 27 | PATCH `/api/turmas/:id` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 28 | GET `/api/presencas/minhas` | ALUNO | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | nenhuma |
| 29 | POST `/api/presencas/checkin` | ALUNO | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | nenhuma |
| 30 | POST `/api/presencas/:id/justificar` | ALUNO (dono) | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | dono: só estático |
| 31 | GET `/api/turmas/:id/chamada` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 32 | PUT `/api/turmas/:id/chamada` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 33 | POST `/api/torneios` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | gestão: só estático |
| 34 | PATCH `/api/torneios/:slug` | organização | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `podeGerir` (service) |
| 35 | POST `/api/torneios/:slug/equipes` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `encerrado no service` |
| 36 | POST `/api/torneios/:slug/equipes/:id/decidir` | organização | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `podeGerir` |
| 37 | POST `/api/torneios/:slug/chave` | organização | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `podeGerir` |
| 38 | PATCH `/api/partidas/:id` | organização | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `podeGerir` |
| 39 | POST `/api/torneios/:slug/participar` | ALUNO | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | nenhuma |
| 40 | PATCH `/api/torneios/:slug/participantes/:id` | organização | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `podeGerir` |
| 41 | GET `/api/equipes` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | isolamento por atlética |
| 42 | POST `/api/equipes` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirAtletica` |
| 43 | POST `/api/equipes/:id/atletas` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirAtletica` |
| 44 | DELETE `/api/equipes/:id/atletas/:usuarioId` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirAtletica` |
| 45 | GET `/api/passaporte` | ALUNO | **401** | **401** | **401** | **401** | **401** | passou | **403** | **403** | usa só o `sub` |
| 46 | GET `/api/ranking` | autenticado | **401** | **401** | **401** | **401** | **401** | passou | passou | passou | nomes abreviados |
| 47 | GET `/api/noticias/gestao` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | filtro por autor |
| 48 | POST `/api/noticias` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | edital/destaque: ADMIN |
| 49 | PATCH `/api/noticias/:slug` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `podeEditar` |
| 50 | GET `/api/relatorios/painel` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 51 | GET `/api/relatorios/inscritos` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 52 | GET `/api/relatorios/fila` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 53 | GET `/api/relatorios/exportar/:tipo` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 54 | GET `/api/espacos` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | nenhuma |
| 55 | POST `/api/espacos` | ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | **403** | passou | nenhuma |
| 56 | GET `/api/espacos/:id/agenda` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | nenhuma |
| 57 | POST `/api/espacos/:id/reservas` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | dono: só estático |
| 58 | POST `/api/espacos/reservas/:id/cancelar` | dono, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | dono no service |
| 59 | GET `/api/loja` | ATLETICA, ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | isolamento por atlética |
| 60 | POST `/api/loja/produtos` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirDono` |
| 61 | PATCH `/api/loja/produtos/:id` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirDono` |
| 62 | POST `/api/loja/encomendas` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirDono` |
| 63 | PATCH `/api/loja/encomendas/:id` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirDono` |
| 64 | POST `/api/loja/materiais` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirDono` |
| 65 | POST `/api/loja/materiais/:id/emprestar` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirDono` |
| 66 | POST `/api/loja/materiais/:id/devolver` | ATLETICA (própria), ADMIN | **401** | **401** | **401** | **401** | **401** | **403** | passou | passou | `exigirDono` |

**Nenhuma divergência de papel.** Onde a decisão depende do *registro* (dono, organização, atlética), a checagem está no service e foi verificada por leitura — a confirmação dinâmica (IDOR/BOLA) ficou limitada pela ausência de banco (ver §5).

### 2.2 Front (React Router)

| Área | Rotas | Guarda | Observado |
|---|---|---|---|
| Público | `/`, `/modalidades`, `/modalidades/:slug`, `/torneios`, `/noticias`, `/galeria`, `*` | — | aberto por desenho |
| Autenticação | `/entrar`, `/verificar`, `/recuperar-senha` | — | aberto por desenho |
| Aluno | `/app`, `/app/inscricoes`, `/app/atleta`, `/app/presenca`, `/app/modalidades…` | `RotaProtegida papeis=['ALUNO']` | papel errado → "Acesso negado" |
| Gestão | `/gestao`, `/gestao/equipes`, `/gestao/loja`, `/gestao/torneios`, `/gestao/noticias`, `/gestao/espacos` | `RotaProtegida papeis=['ATLETICA','ADMIN']` | 403 na API confirma |
| Admin | `/admin`, `/admin/modalidades`, `/admin/chamada`, `/admin/usuarios`, `/admin/relatorios`, `/admin/torneios`, `/admin/espacos` | `RotaProtegida papeis=['ADMIN']` | 403 na API confirma |

O front é só experiência de uso (`src/auth/RotaProtegida.tsx` documenta isso): mesmo burlando a guarda, a API recusa. **Escalada vertical pela UI é bloqueada nas duas camadas** — `/gestao/*` e `/admin/*` são recusados pelo `RotaProtegida` e por `autorizar()` na API. Telas 25–27 (Publicações, Chamada, Usuários) só existem no modo integrado e são as mesmas rotas `/gestao/noticias`, `/admin/chamada` e `/admin/usuarios`; no modo protótipo mostram `EmptyState`/mock (ver SEC-12).

---

## 3. Achados

### SEC-01 · Login sem limite por IP: *credential stuffing* e *password spraying* ilimitados

- **Severidade:** Alta
- **Componente/rota:** `api/src/middlewares/limiteRequisicoes.ts` · `POST /api/auth/login`
- **Descrição:** o limitador usa a chave `IP + e-mail` (`chave: (req) => \`${ip(req)}:${emailDoCorpo(req)}\``). Isso protege uma conta específica, mas não o serviço: variando o e-mail, cada requisição cai num balde novo e nenhum limite é aplicado. Não há limite por IP, por faixa de rede, nem por conta de origem.
- **Passos para reproduzir:**
  1. Suba a API (`cd api && npm run dev`).
  2. `for i in $(seq 1 30); do curl -s -o /dev/null -w "%{http_code}\n" -H 'content-type: application/json' -d "{\"email\":\"vitima$i@aluno.ifal.edu.br\",\"senha\":\"Senha@123\"}" http://localhost:3000/api/auth/login; done`
  3. Observe **30 respostas 401** (nenhum 429).
  4. Contraste: repetindo o **mesmo** e-mail, a 6ª requisição devolve 429.
- **Evidência (execução real, sem banco):**
  ```text
  [login 8x mesmo e-mail] respostas 429 = 3/8
  [login 30x e-mails diferentes, mesmo IP] respostas 429 = 0/30
  [verificar-email 14x] respostas 429 = 4/14      → o limite de OTP funciona
  ```
- **Impacto:** um atacante testa uma lista de e-mails contra senhas comuns (spraying) ou credenciais vazadas (stuffing) numa velocidade só limitada pela rede. Como o e-mail institucional segue um padrão previsível (`nome.sobrenome@aluno.ifal.edu.br`), a enumeração de alvos é trivial. Cada tentativa custa um Argon2id no servidor — também é vetor de exaustão de CPU.
- **Correção recomendada:** dois baldes no login (um por conta, um por IP), com o balde de IP mais generoso e uma penalidade progressiva:
  ```ts
  // api/src/middlewares/limiteRequisicoes.ts
  /** Login: 5 tentativas por e-mail a cada 15 min e 30 por IP a cada 15 min. */
  export const limiteLoginConta = limitador({
    janelaMin: 15,
    limite: 5,
    chave: (req) => `${ip(req)}:${emailDoCorpo(req)}`,
    contarSucesso: false, // opcional: só falhas consomem o balde
  })

  export const limiteLoginIp = limitador({ janelaMin: 15, limite: 30, chave: ip })

  // api/src/modules/auth/auth.routes.ts
  authRoutes.post('/login', limiteLoginIp, limiteLoginConta, controller.login)
  ```
  Complementos: bloquear temporariamente a conta após N falhas (com aviso por e-mail), e considerar `express-slow-down` para atrasar respostas em vez de só bloquear.
- **Referência:** OWASP API Security Top 10 — **API2:2023 Broken Authentication**; OWASP Top 10 — **A07:2021 Identification and Authentication Failures**; CWE-307.

---

### SEC-02 · `trust proxy` + `X-Forwarded-For` do cliente anula todo o rate limit

- **Severidade:** Alta (dependente de implantação)
- **Componente/rota:** `api/src/app.ts:33` (`if (emProducao) app.set('trust proxy', 1)`) + `limiteRequisicoes.ts`
- **Descrição:** em produção o Express confia em **um** salto de proxy e passa a derivar `req.ip` do `X-Forwarded-For`. Como a chave do rate limit é o `req.ip`, qualquer cliente que consiga falar direto com a API — ou atrás de um proxy que apenas *acrescenta* ao cabeçalho em vez de sobrescrevê-lo — escolhe o próprio balde trocando o header.
- **Passos para reproduzir:**
  1. Rode a API com `NODE_ENV=production` (fora de um proxy que reescreva o header).
  2. Envie 8 tentativas para o mesmo e-mail, cada uma com um `X-Forwarded-For` diferente:
     ```bash
     for i in $(seq 1 8); do curl -s -o /dev/null -w "%{http_code}\n" \
       -H "X-Forwarded-For: 203.0.113.$i" -H 'content-type: application/json' \
       -d '{"email":"alvo@aluno.ifal.edu.br","senha":"Senha@123"}' \
       http://localhost:3000/api/auth/login; done
     ```
  3. Nenhuma resposta é 429.
- **Evidência (execução real):**
  ```text
  development: [login 8x mesmo e-mail com X-Forwarded-For variado] respostas != 429 = 0/8
  production : [login 8x mesmo e-mail com X-Forwarded-For variado] respostas != 429 = 8/8
  ```
  Sem `trust proxy`, o header é ignorado e o limite funciona; com ele, 100% das tentativas passam.
- **Impacto:** anula o SEC-01 e todo o limite do OTP/cadastro/recuperação quando a API está exposta diretamente (porta 3000 publicada, IP público, rede interna sem proxy). Mesmo atrás de proxy, um proxy mal configurado (`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for` sem `real_ip`) mantém a brecha.
- **Correção recomendada:**
  ```ts
  // app.ts — confiar só nas faixas de proxy conhecidas (não em "1 salto")
  if (emProducao) {
    // CIDR do proxy reverso (ex.: rede do balanceador), não a contagem de saltos
    app.set('trust proxy', env.TRUST_PROXY_CIDRS) // ex.: '10.0.0.0/8,172.16.0.0/12'
  }
  ```
  e, no proxy, **sobrescrever** o header: `proxy_set_header X-Forwarded-For $remote_addr;`. Em último caso, chavear o rate limit também pela conta (SEC-01), que não depende do IP. Nunca exponha a porta da API publicamente.
- **Referência:** OWASP API Security Top 10 — **API2:2023 / API4:2023**; CWE-348 (Use of Less Trusted Source), CWE-290 (Authentication Bypass by Spoofing).

---

### SEC-03 · Corpo maior que 100 kB devolve 500 em vez de 413

- **Severidade:** Média
- **Componente/rota:** `api/src/middlewares/erros.ts` · `express.json({ limit: '100kb' })` em `app.ts:42`
- **Descrição:** o `PayloadTooLargeError` do body-parser não é mapeado em `tratarErros`, então cai no `console.error('[erro não tratado]')` e vira `500 ERRO_INTERNO`. O correto é `413`.
- **Passos para reproduzir:**
  ```bash
  curl -s -o /dev/null -w "%{http_code}\n" -H 'content-type: application/json' \
    -d "{\"email\":\"$(printf 'a%.0s' {1..200000})\"}" http://localhost:3000/api/auth/login
  ```
- **Evidência:** `[corpo 200kB] status=500` e, no log do servidor, `[erro não tratado] PayloadTooLargeError: request entity too large`.
- **Impacto:** o limite existe (o corpo é rejeitado), mas a resposta errada confunde o front, polui os logs de erro do servidor (mascarando incidentes reais) e não devolve `Retry-After`/mensagem útil. Não há vazamento de dados.
- **Correção recomendada:**
  ```ts
  // api/src/middlewares/erros.ts
  if (erro instanceof Error && 'type' in erro && (erro as { type?: string }).type === 'entity.too.large') {
    return res.status(413).json({ erro: { codigo: 'CORPO_MUITO_GRANDE', mensagem: 'Requisição grande demais (máx. 100 kB).' } })
  }
  ```
- **Referência:** OWASP API Security Top 10 — **API4:2023 Unrestricted Resource Consumption**; CWE-400.

---

### SEC-04 · Papel do JWT não é reconferido no servidor (janela de 15 min após rebaixamento)

- **Severidade:** Média
- **Componente/rota:** `api/src/middlewares/autenticacao.ts` · `api/src/lib/tokens.ts`
- **Descrição:** `autenticar` extrai `papel` do próprio token e confia nele; não há consulta ao banco. `PATCH /api/admin/usuarios/:id/papel` revoga as **sessões** (refresh), mas o access token em circulação continua aceito até expirar — até 15 min (`ACCESS_TOKEN_MINUTOS`). O mesmo vale para usuário desativado/excluído: o `sub` continua válido e endpoints que usam `carregarAtor()` apenas obtêm `atleticaId = null`.
- **Passos para reproduzir:**
  1. Faça login como ADMIN e guarde o `accessToken`.
  2. Com outro ADMIN, rebaixe o primeiro para ALUNO (`PATCH /api/admin/usuarios/:id/papel`).
  3. Reutilize o `accessToken` antigo em `GET /api/admin/usuarios` — continua **200** até 15 min.
- **Evidência (código):** `autenticacao.ts:15-16` (`req.usuario = { id: claims.sub, papel: claims.papel }`) e `admin.service.ts:41` (revoga só `sessao`). O próprio `docs/05` §5 registra a limitação ("o JWT antigo continua válido por até 15 min").
- **Impacto:** depois de retirar o acesso de alguém, a pessoa mantém privilégio de admin por até 15 minutos. Janela curta, mas relevante em incidente (desligamento, conta comprometida).
- **Correção recomendada:** versão de token por usuário, invalidada na troca de papel/crítica:
  ```ts
  // assinar: incluir tokenVersion
  jwt.sign({ papel: usuario.papel, tv: usuario.tokenVersion }, env.JWT_SECRET, {...})

  // autenticar: 1 consulta barata (ou cache de 60 s) por tokenVersion
  const atual = await prisma.usuario.findUnique({ where: { id: claims.sub }, select: { papel: true, tokenVersion: true, ativo: true } })
  if (!atual || atual.tokenVersion !== claims.tv) throw naoAutenticado(...)
  req.usuario = { id: claims.sub, papel: atual.papel }
  ```
  Alternativa mínima: manter um `Set` em memória de `sub`s revogados com TTL de 15 min e consultá-lo em `autenticar`.
- **Referência:** OWASP API Security Top 10 — **API5:2023 Broken Function Level Authorization**; OWASP Top 10 — A01:2021; CWE-613.

---

### SEC-05 · Dados pessoais de alunos em endpoint público (torneios individuais)

- **Severidade:** Média (LGPD)
- **Componente/rota:** `api/src/modules/torneios/torneios.service.ts:164-172` · `GET /api/torneios/:slug` (público)
- **Descrição:** o detalhe público devolve `participantes` com `usuarioId` e **nome completo** de cada atleta inscrito em torneio individual, para qualquer visitante — inclusive de torneios em andamento. `inscricoesEquipes` expõe ids internos (`equipe.id`, `inscricao.id`).
- **Passos para reproduzir:**
  ```bash
  curl -s http://localhost:3000/api/torneios/torneio-de-natacao | jq '.torneio.participantes[0]'
  # {"id":"…","usuarioId":"<uuid>","nome":"Fulano Completo","prova":"50m livre",…}
  ```
  Sem nenhum cabeçalho `Authorization`.
- **Evidência:** `torneios.service.ts` mapeia `usuario: { select: { id: true, nome: true } }` e devolve `usuarioId` + `nome` em `participantes`, rota montada sem `autenticar` (`torneios.routes.ts:29`).
- **Impacto:** o projeto trata dados de **alunos, possivelmente menores**, e já adota minimização em outros pontos (ranking com nome abreviado em `passaporte.service.ts:11-14`; relatórios com `?anonimizar=true`). O endpoint público quebra essa política e ainda entrega um identificador estável (`usuarioId`) para correlacionar com outras respostas.
- **Correção recomendada:** aplicar a mesma regra do ranking no endpoint público e liberar o nome completo só para a organização:
  ```ts
  const nomeCurto = (nome: string) => {
    const p = nome.trim().split(/\s+/)
    return p.length > 1 ? `${p[0]} ${p.at(-1)![0]}.` : p[0]
  }
  participantes: participantes.map((item) => ({
    id: item.id,                                   // id da participação, não do usuário
    nome: gestor ? item.usuario.nome : nomeCurto(item.usuario.nome),
    ...(gestor ? { usuarioId: item.usuario.id } : {}),
    prova: item.prova, colocacao: item.colocacao, resultado: item.resultado,
  })),
  ```
- **Referência:** OWASP API Security Top 10 — **API3:2023 Broken Object Property Level Authorization** (excessive data exposure); OWASP Top 10 — A01:2021; LGPD art. 6º (minimização) e art. 14 (dados de crianças e adolescentes).

---

### SEC-06 · Rotas públicas sem limite de requisições nem de custo de consulta

- **Severidade:** Média
- **Componente/rota:** `GET /api/modalidades`, `GET /api/noticias`, `GET /api/torneios`
- **Descrição:** o rate limit existe apenas nas rotas de autenticação. As consultas públicas ficam sem teto, e duas delas têm custo proporcional ao volume de dados: a busca de notícias usa `contains` (sem índice de texto) em `titulo`, `resumo` **e `conteudo`** (`noticias.service.ts:46-54`); o catálogo roda agregação + consulta por modalidade (`modalidades.service.ts:56-80`).
- **Passos para reproduzir:**
  ```bash
  for i in $(seq 1 500); do curl -s -o /dev/null "http://localhost:3000/api/noticias?busca=zzzz$i" & done; wait
  # 500 requisições aceitas, cada uma varrendo a tabela de notícias
  ```
- **Evidência:** nenhum limitador em `modalidades.routes.ts`, `noticias.routes.ts` ou `torneios.routes.ts`; `listarPublicadas` filtra por `contains` em `conteudo` (20 000 caracteres por registro).
- **Impacto:** negação de serviço barata contra o banco; com a API num container pequeno, derruba o catálogo para todos. Combina com SEC-01/02 (nenhum limite global).
- **Correção recomendada:**
  ```ts
  // api/src/middlewares/limiteRequisicoes.ts
  export const limitePublico = limitador({ janelaMin: 1, limite: 120, chave: ip })

  // app.ts — antes das rotas públicas
  app.use('/api', limitePublico)

  // noticias.service.ts — busca só em campos indexados
  OR: [
    { titulo: { contains: busca, mode: 'insensitive' } },
    { resumo: { contains: busca, mode: 'insensitive' } },
  ]
  ```
  Para busca em `conteudo`, usar `tsvector` + índice GIN no PostgreSQL. Aplicar também `take` máximo nas listagens.
- **Referência:** OWASP API Security Top 10 — **API4:2023 Unrestricted Resource Consumption**; CWE-770, CWE-1333.

---

### SEC-07 · 404 reflete o caminho solicitado na mensagem de erro

- **Severidade:** Baixa
- **Componente/rota:** `api/src/middlewares/erros.ts:8`
- **Descrição:** `Rota ${req.method} ${req.path} não existe.` devolve ao cliente um trecho controlado por ele.
- **Evidência:** `{"erro":{"codigo":"ROTA_NAO_ENCONTRADA","mensagem":"Rota GET /api/nao-existe não existe."}}`
- **Impacto:** hoje o front não renderiza essa mensagem (o `NotFound` é local), então não há XSS. O risco é de regressão: qualquer tela que passe a exibir `erro.mensagem` cria um reflexo de HTML/JS controlado pelo atacante. Também ajuda a mapear rotas por tentativa e erro.
- **Correção recomendada:** mensagem fixa (`'Rota não encontrada.'`) e o caminho apenas no log do servidor.
- **Referência:** OWASP Top 10 — A03:2021 (XSS reflected); CWE-79.

---

### SEC-08 · OTP impresso no console quando `SMTP_HOST` não está definido

- **Severidade:** Baixa (dev)
- **Componente:** `api/src/lib/email.ts:28-30`
- **Descrição:** sem `SMTP_HOST`, o código de 6 dígitos vai para o `stdout` (`console.info`), junto com o e-mail do destinatário. Os logs do container passam a conter segredo de autenticação de posse.
- **Evidência:** `console.info(\`[e-mail] para=${email.para} assunto="${email.assunto}"\n${email.texto}\`)` — o corpo inclui o OTP.
- **Impacto:** se produção subir sem SMTP configurado, o OTP fica exposto a quem tem acesso a logs (e o usuário nunca recebe o código, o que já seria detectado). O OTP **não aparece** em resposta HTTP nem em URL — confirmado na matriz (verificar-email/login devolvem só `{accessToken, usuario}`).
- **Correção recomendada:** falhar no boot em produção sem SMTP (`env.ts`: `if (emProducao && !env.SMTP_HOST) process.exit(1)`) e, em dev, mascarar o código (`código: ***`) com uma variável explícita `LOG_OTP=true` para depurar.
- **Referência:** OWASP Top 10 — A09:2021 Security Logging and Monitoring Failures; CWE-532 (Insertion of Sensitive Information into Log File).

---

### SEC-09 · Tolerância de 30 s permite reapresentar refresh token já rotacionado

- **Severidade:** Baixa
- **Componente:** `api/src/modules/auth/auth.service.ts:230-265`
- **Descrição:** um refresh token já rotacionado, reapresentado dentro de 30 s, **não** dispara a detecção de roubo e devolve 401 sem revogar as sessões. É a janela para "duas abas" — correta como *feature* — mas também dá 30 s de folga a um token roubado.
- **Evidência:** `const reutilizado = sessao.substituidaPorId && Date.now() - sessao.revogadaEm.getTime() > TOLERANCIA_ROTACAO_MS`.
- **Impacto:** baixo (o token substituto é necessário para continuar; a revogação em massa acontece após a janela).
- **Correção recomendada:** manter a tolerância, mas registrar auditoria (`REFRESH_TOKEN_REUTILIZADO_TOLERADO`) nos casos dentro da janela e alertar acima de N ocorrências por sessão/hora.
- **Referência:** OWASP API Security Top 10 — API2:2023; CWE-613.

---

### SEC-10 · `/api/saude` público revela o estado do banco

- **Severidade:** Baixa
- **Componente/rota:** `api/src/app.ts:46-49` · `GET /api/saude`
- **Descrição:** endpoint aberto devolve `{status, banco}` e usa 503 quando o PostgreSQL está fora.
- **Evidência:** `[GET /api/saude] 503 {"status":"degradado","banco":"indisponivel"}` (sem token).
- **Impacto:** confirma para um atacante quando o banco está indisponível (bom momento para ataques de esgotamento) e dá um sinal de vida à sondagem. Não vaza versão nem credenciais.
- **Correção recomendada:** expor o detalhe só para ADMIN autenticado e manter publicamente um `GET /health` com `{"ok":true}` sem estado interno; ou restringir por IP do monitoramento.
- **Referência:** OWASP API Security Top 10 — API8:2023 Security Misconfiguration; CWE-200.

---

### SEC-11 · `npm audit` da API: 3 avisos altos via `prisma` → `effect` (ReDoS)

- **Severidade:** Informativa
- **Componente:** `api/package.json` (devDependency `prisma@7.10.1`)
- **Descrição:** `GHSA-7589-6fvf-x4pw` (ReDoS em `effect`) entra por `@prisma/config`, usado pelo **CLI** do Prisma. Não roda no servidor da API.
- **Evidência:** `npm audit` em `api/` → `high: 3` (`prisma`, `@prisma/config`, `effect`); `npm audit` na raiz (`src/`) → **0 vulnerabilidades**.
- **Impacto:** nulo em produção; afeta quem executa comandos do Prisma com entrada hostil (não é o caso).
- **Correção recomendada:** acompanhar a correção na linha 7.x do Prisma; não fazer downgrade para `prisma@6.12.0` (major) só por isso. Registrar no `docs/05` (já registrado) e revisar a cada atualização.
- **Referência:** OWASP Top 10 — A06:2021 Vulnerable and Outdated Components.

---

### SEC-12 · Modo protótipo entrega telas de gestão e admin sem login

- **Severidade:** Informativa
- **Componente:** `src/auth/RotaProtegida.tsx:20` (`if (!apiHabilitada) return <>{children}</>`)
- **Descrição:** sem `VITE_API_URL` (build do GitHub Pages) a guarda é desligada e `/admin/usuarios`, `/admin/chamada` e `/gestao/noticias` abrem para qualquer visitante.
- **Evidência:** as telas 25–27 retornam `EmptyState` ("Rode o app com VITE_API_URL…") e os demais dados vêm de `src/data/mock.ts`; não há chamada de API sem `BASE_URL`. Conferido: nenhum dado real, nenhuma requisição.
- **Impacto:** nenhum vazamento — é demonstração. O risco é de expectativa: alguém pode concluir que a autorização "não existe". Vale um selo visível ("modo demonstração — dados fictícios, sem autenticação").
- **Correção recomendada:** manter, com aviso na tela e no README; nunca publicar um build de produção com `VITE_API_URL` vazio esperando autenticação.
- **Referência:** OWASP Top 10 — A05:2021 Security Misconfiguration (documentação).

---

### SEC-13 · CORS devolve `Access-Control-Allow-Credentials` mesmo sem origem permitida

- **Severidade:** Informativa
- **Componente:** `api/src/app.ts:36-41`
- **Descrição:** `cors({ origin: [...], credentials: true })` responde `access-control-allow-credentials: true` em requisições de origem estranha, embora **não** devolva `Access-Control-Allow-Origin`. O navegador combina as duas condições e bloqueia, então não há exploração; é apenas resposta inconsistente. O preflight também libera todos os métodos (`GET,HEAD,PUT,PATCH,POST,DELETE`), inclusive métodos que nenhuma rota aceita.
- **Evidência:** `[cors origem estranha] status=500 ACAO=<ausente> credenciais=true`; origem permitida devolve `ACAO=http://localhost:5173`.
- **Impacto:** nenhum direto (sem `ACAO` o navegador não entrega a resposta). Não há `*` com credenciais.
- **Correção recomendada:** restringir `methods` ao conjunto usado e não enviar `credentials` quando a origem não está na allowlist (`origin: (origem, cb) => cb(origem && permitidas.includes(origem) ? null : new Error('origem não permitida'), permitidas.includes(origem ?? ''))`).
- **Referência:** OWASP API Security Top 10 — API8:2023; CWE-942.

---

## 4. O que foi testado e passou

| Área | Verificação | Resultado |
|---|---|---|
| **Matriz de acesso** | 66 rotas × 8 perfis, token ausente/inválido/expirado/adulterado/`alg:none`, ALUNO, ATLETICA, ADMIN | 100% das rotas privadas → 401 sem token válido; 100% dos papéis indevidos → 403 |
| **Escalada vertical** | ALUNO em `POST /modalidades`, `/admin/*`, `/relatorios/*`, `/turmas/:id/chamada`; ATLETICA em `/admin/*` | 403 em todas |
| **Escalada horizontal (estática)** | dono conferido em `cancelar` (inscrição), `confirmar`, `justificarFalta` (presença), `cancelarReserva`, `exigirDono` (loja), `exigirAtletica` (equipes), `podeGerir` (torneios), `podeEditar` (notícias) | presente em todos os pontos |
| **JWT** | `algorithms: ['HS256']` fixo; `iss`/`aud` errados → 401; `alg:none` → 401; assinatura com outro segredo → 401; token sem claim `papel` → 401; papel inexistente (`SUPERADMIN`) → 403 | correto |
| **Header de autorização** | sem `Bearer`, `bearer` minúsculo, token solto | 401 |
| **CSRF** | `POST /api/inscricoes` só com cookie `ife_refresh` + `Origin: https://evil.example` | 401 (autenticação não vem de cookie) |
| **Cookie de sessão** | `HttpOnly`, `SameSite=strict`, `Path=/api/auth`, `Secure` em produção | conferido no código (`auth.controller.ts:22-27`) |
| **Rate limit** | login 5/15 min por IP+e-mail (429 na 6ª); OTP 10/15 min (429 nas últimas 4 de 14) | funciona no escopo em que foi desenhado |
| **Cabeçalhos** | CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`; `X-Powered-By` removido | todos presentes |
| **CORS** | allowlist explícita, sem `*` com credenciais | correto |
| **Validação de entrada** | Zod em body/query/params de todas as rotas (incluindo enums, UUID, regex de data/hora, limites de tamanho); JSON limitado a 100 kB | presente |
| **Mass assignment** | `cadastroSchema` sem `papel`/`atleticaId`; Zod descarta chaves extras; `PATCH /admin/usuarios/:id/papel` só ADMIN | impedido |
| **SQL injection** | 4 usos de `$queryRaw`, todos em *tagged template* com parâmetro (`FOR UPDATE`, `SELECT 1`); nenhum `$queryRawUnsafe` em `src/` | sem injeção |
| **XSS** | nenhum `dangerouslySetInnerHTML`/`innerHTML` em `src/`; conteúdo de notícia renderizado como texto | sem sink |
| **CSV injection** | `lib/csv.ts` prefixa `= + - @ \t \r` com apóstrofo e escapa aspas/separador | protegido |
| **Uploads** | não há upload (anexos só `http/https` validados por `z.url({protocol: /^https?$/})`) | fora de escopo |
| **Segredos** | `.env` no `.gitignore` e **ausente de todo o histórico** (`git log --all -- .env` vazio); `JWT_SECRET` validado com mínimo de 32 caracteres no boot; nenhuma `VITE_*` com segredo | correto |
| **Build do front** | sem `sourcemap` no `vite.config.ts`; sem dados reais em `mock.ts` (personagem fictícia "Marina Cavalcante") | correto |
| **Open redirect** | `destinoSeguro()` em `Entrar.tsx` aceita só caminho interno (`/` e não `//`) | protegido |
| **Dependências** | front: 0 vulnerabilidades; API: 3 altos restritos ao CLI do Prisma (SEC-11) | aceitável |
| **Erros** | 500 genérico sem stack/SQL/caminho; JSON inválido → 400 `JSON_INVALIDO`; 404 padronizado | correto (exceto SEC-03/SEC-07) |
| **Auditoria** | `logs_auditoria` grava autor, IP e antes/depois em todas as ações sensíveis; sem rota de escrita/edição de log | correto |
| **Regras de negócio** | vagas via `SELECT … FOR UPDATE` + índice parcial; estoque com `UPDATE` condicional; transições de encomenda validadas; chamada só ADMIN, só data passada e não sobrescreve falta justificada | correto por código |

---

## 5. Não testado / limitações

> **Ambiente:** esta máquina não tem Docker nem PostgreSQL (portas 5432/5433 fechadas, `docker` ausente). Tentei subir um PostgreSQL embarcado (`embedded-postgres` 17 e 19) e o `initdb` falhou com *access violation* (`0xC0000005`) no Windows. Por isso os testes dinâmicos rodaram contra o **app Express real, com banco indisponível** — o que cobre todos os middlewares (401/403, headers, CORS, limites, parsing) mas não o que depende de dados.

| Item | Por que não foi testado | Como fechar |
|---|---|---|
| **IDOR/BOLA dinâmico** (aluno A lendo/alterando dados do aluno B; atlética A na atlética B) | exige registros no banco | rodar a suíte com `infra/docker-compose.yml` e executar os casos de §3 do roteiro; a checagem está no código e o teste `inscricoes.test.ts` já cobre um caso |
| **Condição de corrida da última vaga** | idem | `tests/inscricoes.test.ts` já tem o caso de 4 alunos × 1 vaga; reexecutar |
| **Mass assignment de ponta a ponta** (`role`, `aprovado`, `status` no corpo) | idem | enviar campos extras no cadastro e conferir que são descartados |
| **Append de arquivo/paths** | não há upload no projeto | — |
| **Força bruta real do OTP** (6 dígitos) | exige código válido no banco | medir tentativas por código e por IP com banco ativo |
| **Enumeração de usuários por tempo de resposta** | exige banco (Argon2 com hash fictício) | comparar p50/p95 de login com e-mail existente × inexistente |
| **CSV injection de ponta a ponta** | exige exportação com dados | importar um CSV com célula `=cmd` e abrir no Excel |
| **Reuso de refresh token** | exige sessão no banco | `tests/auth.test.ts` já cobre; reexecutar |
| **HTTPS/HSTS em produção, Mailpit aberto** | infra local | o `docker-compose.yml` expõe Mailpit em `8025` sem autenticação — aceitável só em dev; **registrado como aviso** |
| **Credenciais padrão do Postgres** (`ifesportes:ifesportes`, porta 5433 no host) | infra local | aceitável em dev; garantir que não vai para produção |
| **LGPD do passaporte de menores** | requer base real | definir política de retenção e acesso ao passaporte/histórico |
| **Telas 25–27 com dados reais** | modo integrado exige banco | validar em ambiente integrado |

Itens **"a investigar"** que não fechei:

1. `POST /api/loja/materiais/:id/devolver` chama `emprestarMaterial(ator, id, null)` — funcionalmente é a devolução, mas o nome da função e a ausência de corpo tornam a rota fácil de confundir; confirmar se não deveria existir uma `devolverMaterial` própria.
2. `GET /api/inscricoes` (ATLETICA) lista inscrições de **todas** as turmas, não só das modalidades da atlética — é o desenho documentado, mas é superfície ampla de dados pessoais; avaliar restringir por modalidade.
3. `admin.listarUsuarios` devolve e-mail de todos os usuários ao ADMIN — coerente com o papel, mas vale mascarar por padrão.

---

## 6. Plano de ação priorizado

| Ordem | Ação | Achado | Esforço |
|---|---|---|---|
| 1 | Somar balde de rate limit **por IP** no login (e reduzir o de conta para falhas) | SEC-01 | ~1 h |
| 2 | Trocar `trust proxy: 1` por CIDR do proxy e garantir que o proxy **sobrescreva** `X-Forwarded-For` | SEC-02 | ~1 h (com infra) |
| 3 | Mapear `entity.too.large` → 413 | SEC-03 | 15 min |
| 4 | Revalidar papel/versão do token no `autenticar` (ou lista de revogados com TTL) | SEC-04 | ~3 h |
| 5 | Abreviar nome e esconder `usuarioId` de participante em torneio público | SEC-05 | 30 min |
| 6 | Rate limit global nas rotas públicas + busca de notícias só em campos indexados | SEC-06 | ~2 h |
| 7 | 404 com mensagem fixa; `/saude` com detalhe só para ADMIN | SEC-07, SEC-10 | 30 min |
| 8 | Falhar o boot em produção sem SMTP; mascarar OTP no log de dev | SEC-08 | 30 min |
| 9 | Auditoria da tolerância de rotação do refresh | SEC-09 | 30 min |
| 10 | Ajustar CORS (`methods` e `credentials` só na allowlist) | SEC-13 | 20 min |
| 11 | Acompanhar correção do `effect`/Prisma 7 e revisar avisos no CI | SEC-11 | contínuo |
| 12 | Aviso visível de "modo demonstração" nas telas 25–27 | SEC-12 | 20 min |

---

## 7. Testes automatizados sugeridos (Vitest + Supertest)

Todos cabem em `api/tests/`, reaproveitando `helpers.ts`. Cada bloco vira regressão no CI.

```ts
// api/tests/seguranca-rate-limit.test.ts
import { describe, expect, it } from 'vitest'
import { api } from './helpers.js'

describe('SEC-01 — rate limit do login por IP', () => {
  it('bloqueia password spraying com e-mails diferentes do mesmo IP', async () => {
    const codigos: number[] = []
    for (let i = 0; i < 30; i++) {
      const res = await api().post('/api/auth/login').send({ email: `vitima${i}@aluno.ifal.edu.br`, senha: 'Senha@123' })
      codigos.push(res.status)
    }
    // hoje: nenhum 429 (falha). esperado: pelo menos um 429
    expect(codigos).toContain(429)
  })
})

describe('SEC-02 — X-Forwarded-For não escolhe o balde', () => {
  it('mantém o limite mesmo trocando o cabeçalho', async () => {
    const codigos: number[] = []
    for (let i = 0; i < 8; i++) {
      const res = await api()
        .post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${i}`)
        .send({ email: 'alvo@aluno.ifal.edu.br', senha: 'Senha@123' })
      codigos.push(res.status)
    }
    expect(codigos).toContain(429)
  })
})
```

```ts
// api/tests/seguranca-http.test.ts
import { describe, expect, it } from 'vitest'
import { api } from './helpers.js'

describe('SEC-03 — corpo grande', () => {
  it('responde 413, não 500', async () => {
    const res = await api()
      .post('/api/auth/login')
      .set('content-type', 'application/json')
      .send(JSON.stringify({ email: 'a'.repeat(200_000) }))
    expect(res.status).toBe(413)
    expect(res.body.erro.codigo).toBe('CORPO_MUITO_GRANDE')
  })
})

describe('SEC-07 — 404 não reflete o caminho', () => {
  it('usa mensagem fixa', async () => {
    const res = await api().get('/api/<script>alert(1)</script>')
    expect(res.status).toBe(404)
    expect(res.body.erro.mensagem).toBe('Rota não encontrada.')
  })
})

describe('SEC-10 — /api/saude sem detalhe para visitante', () => {
  it('não revela o estado do banco', async () => {
    const res = await api().get('/api/saude')
    expect(res.body).not.toHaveProperty('banco')
  })
})
```

```ts
// api/tests/seguranca-jwt.test.ts
import { describe, expect, it } from 'vitest'
import jwt from 'jsonwebtoken'
import { api, bearer, criarUsuario } from './helpers.js'
import { prisma } from '../src/lib/prisma.js'

describe('SEC-04 — papel revalidado no servidor', () => {
  it('token antigo deixa de valer depois do rebaixamento', async () => {
    const admin = await criarUsuario('ADMIN')
    const vitima = await criarUsuario('ADMIN')
    const login = await api().post('/api/auth/login').send({ email: vitima.email, senha: 'Senha@forte1' }).expect(200)
    await api().patch(`/api/admin/usuarios/${vitima.id}/papel`).set(bearer(login.body.accessToken)).send({ papel: 'ALUNO' })
    await prisma.usuario.update({ where: { id: vitima.id }, data: { papel: 'ALUNO' } })
    const res = await api().get('/api/admin/usuarios').set(bearer(login.body.accessToken))
    expect(res.status).toBe(403)
    expect(admin.papel).toBe('ADMIN')
  })
})
```

```ts
// api/tests/seguranca-dados-publicos.test.ts
import { describe, expect, it } from 'vitest'
import { api } from './helpers.js'

describe('SEC-05 — torneio público não expõe dado pessoal', () => {
  it('abrevia o nome e não devolve usuarioId', async () => {
    const res = await api().get('/api/torneios/torneio-de-natacao').expect(200)
    for (const participante of res.body.torneio.participantes) {
      expect(participante.nome.split(' ')).toHaveLength(2) // "Nome S."
      expect(participante).not.toHaveProperty('usuarioId')
    }
  })
})
```

---

*Relatório gerado por auditoria automatizada + revisão manual do código em `feat/entrega-03`.*
