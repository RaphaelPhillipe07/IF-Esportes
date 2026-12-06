# Backend, autenticação e segurança

**Projeto:** IF Esportes · **Pasta:** [`api/`](../api/) · **Versão:** 2.0 · 29/11/2026
**Requisitos cobertos:** RF-01 (todos), RF-02, RF-03, RF-04.1–04.7, RF-05.1–05.5, RF-06, RF-07, RF-08, RF-09.1–09.2, RF-11, RF-12, RF-13, RF-14, RF-15 · RN-01 a RN-08 · RNF-03
**Fora do escopo desta entrega:** RF-04.8 (amistosos externos), RF-05.6 (link público do passaporte), papel PROFESSOR — ver `docs/06` §4.

Como rodar: [`api/README.md`](../api/README.md). Modelo de dados: [`06-modelo-de-dados.md`](06-modelo-de-dados.md).

---

## 1. Stack e justificativas

| Camada | Escolha | Por quê |
|---|---|---|
| Linguagem | **TypeScript** (Node.js 22+) | É a mesma linguagem do front (React + TS), o que significa uma só stack para a equipe estudar. A tipagem estrita pega erros em tempo de compilação, e os tipos do banco são gerados pelo Prisma. O doc 04 já previa "Node/TypeScript". |
| Framework HTTP | **Express 5** | Mínimo e muito documentado, fácil de explicar camada a camada. A versão 5 encaminha erros de handlers `async` ao middleware de erro sem `try/catch` em cada rota. |
| Banco | **PostgreSQL 17** | Relacional, com transações ACID e `SELECT … FOR UPDATE` (essencial para não estourar vagas), índices parciais, `CHECK` e arrays (dias da semana). É o banco previsto no doc 04 (`DATABASE_URL=postgresql://…`). |
| ORM | **Prisma 7** | O `schema.prisma` é legível como MER, as migrations são versionadas e o client é tipado. Consultas parametrizadas, sem SQL montado por concatenação, protegem contra SQL injection. |
| Validação | **Zod 4** | Um schema por rota valida e normaliza a entrada (CPF, e-mail, senha) e gera erros por campo para o front. |
| Senhas | **Argon2id** (`argon2`) | Recomendado pela OWASP e exigido pelo RNF-03 ("Argon2id/BCrypt"). |
| Tokens | **JWT** (`jsonwebtoken`) + refresh token opaco | Atende o RNF-03 ("JWT") e o doc 04, §11 ("JWT com expiração curta e refresh token"). |
| Segurança HTTP | `helmet`, `cors`, `express-rate-limit`, `cookie-parser` | Cabeçalhos seguros, CORS restrito, rate limit no login/OTP e leitura do cookie httpOnly. |
| E-mail | `nodemailer` + **Mailpit** (dev) · **Brevo** (produção) | Em dev, o OTP vai por SMTP para o Mailpit (`http://localhost:8025`, nada sai da máquina). Em produção, com `BREVO_API_KEY`, sai pela API HTTP do Brevo, porque o plano gratuito do Render bloqueia as portas SMTP (`docs/10`). |
| Testes | **Vitest + Supertest** | Ferramentas sugeridas no doc 04, §10. Testes de integração batem na API real com um banco de teste. |
| Infra local | **Docker Compose** (`infra/`) | O mesmo Postgres e SMTP para toda a equipe, com um comando. |

---

## 2. Arquitetura

```text
api/src/
  server.ts                 # sobe o HTTP (porta 3000)
  app.ts                    # monta o Express: helmet, cors, json, cookies, rotas, erros
  config/env.ts             # variáveis de ambiente validadas com Zod (falha cedo)
  middlewares/
    autenticacao.ts         # autenticar (JWT) e autorizar(...papeis) — RBAC
    limiteRequisicoes.ts    # rate limit de login, cadastro e OTP
    erros.ts                # 404 e tratamento central de erros
  modules/<domínio>/
    *.routes.ts             # URL + middlewares de acesso
    *.controller.ts         # valida a entrada (Zod) e monta a resposta HTTP
    *.service.ts            # regras de negócio e transações
    *.schemas.ts            # schemas Zod de entrada
  lib/                      # prisma, tokens, segurança (hash), e-mail, auditoria, horário
prisma/
  schema.prisma             # modelo de dados
  migrations/               # SQL versionado
  seed.ts                   # dados de demonstração (os mesmos do protótipo)
tests/                      # Vitest + Supertest
```

**Arquitetura em camadas, organizada por módulo de domínio** (`auth`, `modalidades`, `inscricoes`, `admin`):

```text
Requisição → routes (autenticar / autorizar) → controller (Zod) → service (regras + transação) → Prisma → PostgreSQL
                                                     ↑ AppError / ZodError → middleware de erros → JSON padronizado
```

- **Controllers não têm regra de negócio**, e **services não conhecem HTTP**: recebem dados já validados e lançam `AppError(status, codigo, mensagem, campos?)`.
- **Formato de erro único**: `{ "erro": { "codigo": "TURMA_LOTADA", "mensagem": "…", "campos": { "cpf": ["CPF inválido."] } } }`. O front decide pelo `codigo` e exibe a `mensagem`.
- Não há camada de repositório: o Prisma Client já faz o papel de *data mapper* tipado. Se o projeto crescer, os repositórios entram entre o service e o Prisma sem mexer nas rotas.

### Integração com o front

O front continua na raiz do repositório e ganhou dois modos:

| Modo | Quando | Comportamento |
|---|---|---|
| **Integrado** | `VITE_API_URL` definido (`.env`) | **Todas as telas** usam a API: autenticação, catálogo, inscrições, presença, passaporte, torneios, equipes, notícias, relatórios, espaços e loja. As rotas `/app`, `/gestao` e `/admin` exigem login e o papel certo. Telas extras do modo integrado: Chamada, Publicações, Usuários e atléticas, Torneios da gestão e Recuperação de senha. |
| **Protótipo** | sem `VITE_API_URL` (GitHub Pages) | Tudo como antes, com `src/data/mock.ts`. A galeria segue navegável sem login. |

Peças do front: [`src/lib/api.ts`](../src/lib/api.ts) (cliente HTTP e tokens), [`src/auth/AuthContext.tsx`](../src/auth/AuthContext.tsx) (sessão), [`src/auth/RotaProtegida.tsx`](../src/auth/RotaProtegida.tsx) (guarda de rota) e [`src/data/catalogo.ts`](../src/data/catalogo.ts) (catálogo da API mesclado aos textos e imagens do mock). Em dev, o Vite faz proxy de `/api` para `http://localhost:3000`, então front e API ficam na mesma origem para o navegador.

---

## 3. Autenticação

**Método: JWT de acesso (curta duração) + refresh token opaco em cookie httpOnly, com sessão registrada no banco.** É um modelo híbrido: o JWT dispensa consulta ao banco a cada requisição, e a tabela `sessoes` permite logout real, revogação e detecção de roubo.

### Fluxos

```text
Cadastro   POST /auth/cadastro ─► usuário ALUNO (não verificado) + OTP por e-mail
Verificar  POST /auth/verificar-email {email, codigo} ─► marca e-mail verificado + abre sessão
Login      POST /auth/login {email, senha} ─► 200 { accessToken, usuario } + Set-Cookie ife_refresh
Requisição Authorization: Bearer <accessToken>      (15 min)
Renovar    POST /auth/refresh (cookie) ─► novo accessToken + NOVO refresh token (rotação)
Logout     POST /auth/logout ─► sessão revogada no banco + cookie apagado
```

| Item | Implementação | Arquivo |
|---|---|---|
| Hash de senha | Argon2id, m=19 MiB, t=2, p=1 (mínimo OWASP); salt aleatório embutido no hash | `api/src/lib/seguranca.ts` |
| Token de acesso | JWT **HS256**, `sub` = id do usuário, claim `papel`, `iss`/`aud` fixos, expira em **15 min** | `api/src/lib/tokens.ts` |
| Verificação do JWT | `algorithms: ['HS256']` fixo (bloqueia `alg: none` e troca de algoritmo), confere `iss`, `aud` e `exp` | `api/src/lib/tokens.ts` |
| Refresh token | 256 bits aleatórios (`crypto.randomBytes`); no banco só o **SHA-256**; validade de 7 dias | `api/src/modules/auth/auth.service.ts` (`criarSessao`) |
| Rotação | Cada `/refresh` revoga a sessão anterior e cria outra (`substituida_por_id`). A atualização é condicional (`WHERE revogada_em IS NULL`), então só uma requisição concorrente vence. | `renovarSessao` |
| Detecção de roubo | Um refresh token **já rotacionado** reapresentado após 30 s revoga **todas** as sessões do usuário e grava `REFRESH_TOKEN_REUTILIZADO` na auditoria | `renovarSessao` |
| OTP (RF-01.2) | 6 dígitos via CSPRNG (`crypto.randomInt`), só o hash no banco, expira em 10 min, 5 tentativas, reenvio após 60 s, comparação em tempo constante | `emitirCodigo` / `consumirCodigo` |
| Login exige e-mail verificado | Sem OTP validado, o login responde `403 EMAIL_NAO_VERIFICADO` e o front leva à tela de código | `login` |
| Recuperação de senha (RF-01.3) | `esqueci-senha` → OTP de `RECUPERACAO_SENHA` → `redefinir-senha` troca o hash e **revoga todas as sessões** | `solicitarRecuperacao` / `redefinirSenha` |

### Onde ficam as credenciais e os tokens

| Dado | Onde fica | Por quê |
|---|---|---|
| Senha | Em lugar nenhum. O banco guarda só o hash Argon2id (`usuarios.senha_hash`). | Mesmo com vazamento do banco, a senha não é recuperável. |
| Token de acesso (JWT) | **Memória do JavaScript** (variável em `src/lib/api.ts`), enviado no header `Authorization`. | `localStorage`/`sessionStorage` podem ser lidos por qualquer script injetado (XSS). Em memória, o token some ao fechar a aba. |
| Refresh token | **Cookie** `ife_refresh` com `HttpOnly`, `SameSite` configurável por `COOKIE_SAMESITE` (padrão `Strict`; `None` só quando front e API ficam em domínios diferentes, como no espelho do GitHub Pages), `Path=/api/auth` e `Secure` em produção. No banco, só o SHA-256 (`sessoes.token_hash`). | O JS da página não consegue ler o cookie. Ele só vai para as rotas de sessão e nunca é enviado a partir de outros sites. |
| Segredo do JWT | Variável de ambiente `JWT_SECRET` (mínimo de 32 caracteres, validado na inicialização), fora do Git. | `.env` está no `.gitignore`; o CI usa um segredo próprio. |

**Ao recarregar a página**, o token em memória se perde. O `AuthProvider` chama `/auth/refresh` ao abrir o app, e o cookie restaura a sessão sem pedir a senha de novo.

---

## 4. Autorização e controle de acesso (RBAC — RF-01.4)

Há três papéis (`Papel`): **ALUNO**, **ATLETICA** e **ADMIN**. O papel viaja no JWT e é checado **no servidor** em toda rota privada:

```ts
// api/src/middlewares/autenticacao.ts
export function autorizar(...papeis: Papel[]) {
  return (req, _res, next) => {
    if (!req.usuario) throw naoAutenticado()                  // 401
    if (!papeis.includes(req.usuario.papel)) throw semPermissao() // 403
    next()
  }
}

// api/src/modules/inscricoes/inscricoes.routes.ts
inscricoesRoutes.post('/', autorizar('ALUNO'), controller.solicitar)
inscricoesRoutes.post('/:id/homologar', autorizar('ADMIN', 'ATLETICA'), controller.homologar)
```

| Recurso | Visitante | ALUNO | ATLETICA | ADMIN |
|---|:-:|:-:|:-:|:-:|
| `GET /modalidades` (catálogo) | ✅ | ✅ | ✅ | ✅ |
| `POST /inscricoes` (solicitar vaga) | — | ✅ | — | — |
| `GET /inscricoes/minhas`, `POST /:id/confirmar` | — | ✅ (só as próprias) | — | — |
| `POST /inscricoes/:id/cancelar` | — | ✅ (só as próprias) | — | ✅ (qualquer) |
| `GET /inscricoes`, `POST /:id/homologar` | — | — | ✅ | ✅ |
| `POST/PATCH /modalidades[/:slug]`, `POST /modalidades/:slug/turmas`, `PATCH /turmas/:id` | — | — | — | ✅ |
| `PATCH /partidas/:id` (homologar/corrigir resultado) | — | — | ✅ | ✅ |
| `POST/PATCH /torneios…`, `POST /torneios/:slug/chave`, `POST /torneios/:slug/equipes/:id/decidir` | — | — | ✅ | ✅ |
| `GET/PATCH /admin/usuarios…`, `GET /admin/auditoria` | — | — | — | ✅ |

**RN-09 — homologação e grade oficial:** resultados de partida e inscrições em turma podem ser homologados por ADMIN e ATLETICA; a grade oficial (modalidade, turma e horário) é alterada **somente por ADMIN**. O TAP usava “RN-05” para essa regra, mas a RN-05 do projeto trata da criação da atlética — a matriz acima é a fonte da verdade e a divergência está justificada em [`docs/08`](08-riscos.md) §3.3.

Há duas camadas de controle:

1. **Por papel** (middleware `autorizar`), que decide quem chama a rota.
2. **Por propriedade** (no service), que decide **sobre qual registro** a ação vale. Exemplo: aluno só cancela a **própria** inscrição (`inscricao.usuarioId !== ator.id` → 403). Isso evita IDOR, que é trocar o id na URL para mexer no dado de outra pessoa.

**Elevação de privilégio**: o cadastro **não aceita** campo `papel` (o Zod descarta campos extras, o que impede *mass assignment*), então todo autocadastro nasce ALUNO. Só um ADMIN muda papéis (`PATCH /admin/usuarios/:id/papel`, RN-05), não pode mudar o próprio, e a troca **revoga as sessões** do usuário, para que o novo papel valha no próximo login.

**Front**: `RotaProtegida` redireciona para `/entrar` ou mostra "Acesso negado", mas isso é só experiência de uso. Mesmo que alguém burle o front, a API recusa com 401/403.

---

## 5. Segurança: o que foi feito e por quê

| Risco (OWASP Top 10) | Cuidado aplicado |
|---|---|
| Senhas vazadas | Argon2id. A senha nunca vai para logs nem respostas, e o `usuarioPublico()` remove `senhaHash` e CPF de toda saída. |
| Força bruta / *credential stuffing* | Rate limit de **5 tentativas a cada 15 min por IP + e-mail** no login, 10 cadastros por hora por IP e 10 operações de OTP a cada 15 min. O OTP morre após 5 erros. |
| Enumeração de usuários | O login devolve a mesma mensagem para e-mail inexistente e senha errada, e roda o Argon2 também quando o e-mail não existe (tempo de resposta parecido). Reenvio de código e "esqueci a senha" respondem igual existindo conta ou não. |
| Roubo de token (XSS) | JWT só em memória; refresh em cookie `HttpOnly`; CSP e demais cabeçalhos do `helmet`. |
| CSRF | A API autentica pelo header `Authorization` (que o navegador não envia sozinho). O único cookie é `SameSite=Strict` e restrito a `/api/auth`. |
| Token adulterado / `alg: none` | Assinatura HMAC verificada com algoritmo fixo, `iss`/`aud`/`exp` checados. Testes cobrem token alterado e `alg: none`. |
| Sessão roubada | Refresh token com rotação e detecção de reuso; logout e troca de senha revogam no servidor. |
| SQL injection | Prisma com consultas parametrizadas. As duas consultas `$queryRaw` usam *tagged templates* (parâmetros, não concatenação). |
| Entrada maliciosa | Zod em todas as rotas: tipos, tamanhos, formatos, e-mail institucional, CPF com dígito verificador. JSON limitado a 100 kB. |
| Escalada de privilégio / IDOR | RBAC no servidor + checagem de dono no service + cadastro sem campo `papel`. |
| Condição de corrida (estourar vagas) | Transação com `SELECT … FOR UPDATE` nas linhas do aluno e da turma, mais o índice único parcial no banco (teste com 4 alunos simultâneos disputando 1 vaga). |
| Vazamento de detalhes internos | Erros inesperados viram `500 ERRO_INTERNO` genérico; stack e SQL só no log do servidor. |
| Configuração insegura | `config/env.ts` recusa subir sem `DATABASE_URL` ou com `JWT_SECRET` curto. `Secure` no cookie e `trust proxy` em produção. |
| LGPD | Minimização de dados: a gestão vê nome e matrícula, nunca CPF. Consentimento com data e versão (`consentimento_em`, `consentimento_versao`). Logs sem dados sensíveis. |

**Auditoria (RF-12 / RN-03):** `logs_auditoria` registra cadastro, verificação, login (sucesso e falha), logout, solicitação, fila, promoção, expiração, confirmação, cancelamento, homologação, criação/edição de turma, troca de papel, redefinição de senha e reuso de refresh token. Os registros guardam autor, IP e detalhes antes/depois. Consulta: `GET /api/admin/auditoria`.

**Limitações conhecidas (honestidade técnica):**
- O rate limit é guardado em memória; com várias instâncias da API ele precisa de Redis.
- O processamento de prazos (promoção da fila que expira) é "preguiçoso", executado na próxima operação da turma; em produção, um agendador (cron) deixaria os e-mails pontuais.
- Anexos de notícias e atestados são links; não há upload de arquivos.
- Ao trocar o papel de alguém, o JWT antigo continua válido por até 15 min (as sessões já são revogadas na hora).
- HTTPS é responsabilidade do servidor de produção (proxy reverso). Em produção, o Render serve front e API em HTTPS; em dev, tudo roda em `http://localhost`.
- No site oficial (`if-esportes.onrender.com`), o `/api` é reescrito para a API, então front e API ficam na mesma origem e o cookie é *first-party*. No espelho do Pages, o cookie é de terceiros (`SameSite=None`) e o Safari o bloqueia.
- O `npm audit` aponta um ReDoS na biblioteca `effect`, usada **só pelo CLI do Prisma** (dependência de desenvolvimento, não roda na API).

---

## 6. Funcionalidade principal: inscrição em turmas (RF-03)

Arquivos: [`inscricoes.service.ts`](../api/src/modules/inscricoes/inscricoes.service.ts) e [`vagas.ts`](../api/src/modules/inscricoes/vagas.ts).

```text
POST /api/inscricoes { turmaId, aceiteRegulamento: true }  (ALUNO)
  BEGIN
    SELECT … FROM usuarios WHERE id = $aluno FOR UPDATE      -- serializa pedidos do mesmo aluno
    SELECT … FROM turmas   WHERE id = $turma FOR UPDATE      -- serializa a disputa pela vaga
    expira promoções vencidas da turma (prazo de 24h) e promove a fila
    já tem inscrição viva nesta modalidade?   → 409 JA_INSCRITO
    RN-02: alguma inscrição viva no semestre colide em dia + horário? → 409 CONFLITO_DE_HORARIO
    RN-01: ocupadas < capacidade ? PENDENTE : FILA (com posição)
    grava inscrição + log de auditoria
  COMMIT
  envia e-mails de promoção (fora da transação)
```

**Ciclo de vida da inscrição:**

```text
             vaga livre            homologação (ATLETICA/ADMIN)
 solicitar ─────────────► PENDENTE ───────────────────────────► ATIVA ──► CONCLUIDA
     │ turma lotada           ▲  │                                │
     ▼                        │  │ cancelar / prazo de 24h vencido │ cancelar
   FILA ──────────────────────┘  ▼                                ▼
     (vaga liberada → promovido, CANCELADA ◄──────────────────────┘
      prazo de 24h para confirmar)          (libera a vaga → promove o 1º da fila)
```

| Regra | Onde | Detalhe |
|---|---|---|
| RN-01 capacidade e fila | `solicitar`, `promoverDaFila` | `PENDENTE` e `ATIVA` ocupam vaga. Sem vaga, entra na `FILA`. Posição = ordem do número sequencial. |
| RN-01 promoção automática | `promoverDaFila` | Ao cancelar (ou ao aumentar a capacidade), o primeiro da fila vira `PENDENTE` com `prazo_confirmacao` = agora + 24h e recebe e-mail. |
| RN-01 prazo de confirmação | `expirarPromocoesVencidas` | Promoção não confirmada no prazo é cancelada e a vaga passa ao próximo. O processamento é "preguiçoso" (antes de qualquer operação na turma), sem precisar de cron no MVP. |
| RN-02 conflito de horário | `lib/horario.ts` → `horariosConflitam` | Conflita se há **dia em comum** e as faixas `[início, fim)` se sobrepõem. Terminar às 18:00 e outra começar às 18:00 não conflita. Compara inscrições vivas (incluindo a fila) do mesmo semestre. |
| Unicidade | service + índice parcial | Uma inscrição viva por modalidade. O banco impede duplicata na mesma turma mesmo sob corrida. |
| RF-02.4 conflito de espaço | `modalidades.service.ts` → `criarTurma` | Ao cadastrar turma, o mesmo local não pode ter outra turma ativa no mesmo dia e horário. |

---

## 7. Demais módulos

Todos seguem a mesma arquitetura (routes → controller/schema Zod → service → Prisma) e registram as ações na auditoria.

| Módulo | Pasta | Regras principais |
|---|---|---|
| Presença (RF-11, RN-07) | `modules/presencas/` | Check-in de 30 min antes até o fim do treino, uma vez por encontro, no fuso de Maceió (`lib/calendario.ts`). A chamada só aceita data passada e dia de aula, e não sobrescreve falta justificada. A frequência é `presentes / (presentes + faltas)`. **RN-07:** abaixo de 75% (com 4+ chamadas) o aluno recebe alerta; se continuar abaixo num encontro posterior ao alerta, é desligado, e a vaga vai para a fila (`frequencia.ts`). **RF-03.5:** aluno só cancela vaga homologada com 24h de antecedência do próximo treino. |
| Torneios (RF-04, RN-03, RN-05, RN-08) | `modules/torneios/`, `modules/equipes/` | Gestão pela atlética organizadora ou pela coordenação (`podeGerir`). Inscrição de equipe com 8 a 14 atletas e aprovação. A chave eliminatória completa com byes, e o vencedor avança ao homologar; nos pontos corridos é todos contra todos (`chave.ts`). Não há empate na eliminatória. **RN-03:** resultado homologado só muda com justificativa e log antes/depois. Classificação por pontos, saldo e gols pró. **RN-08:** atleta em uma única equipe por modalidade (índice único). |
| Passaporte e ranking (RF-05, RF-15) | `modules/passaporte/` | Histórico de torneios por equipe e individuais. Medalhas: final e semifinais da eliminatória, top 3 dos pontos corridos encerrados e colocação nas provas (`medalhas.ts`). Conquistas derivadas dos dados. Ranking mensal: 10 pontos por presença, sequência de presenças e nomes abreviados (LGPD). |
| Notícias (RF-06) | `modules/noticias/` | Rascunho e publicação, autoria registrada. Edital e destaque são da coordenação; o destaque é único (índice parcial). Anexos só `http/https`. |
| Relatórios (RF-07, RF-08) | `modules/relatorios/`, `lib/csv.ts` | Indicadores, ocupação por faixa, por espaço e mapa dia × hora, fila com tempo de espera. CSV com `;`, BOM UTF-8 e **proteção contra CSV injection**; só ADMIN e auditado. PDF pela impressão do navegador. |
| Espaços (RF-13) | `modules/espacos/` | Grade semanal com aulas das turmas (`turmas.local = espacos.nome`) e reservas. Reserva com o espaço travado na transação, recusando conflito com aula ou com outra reserva. |
| Loja (RF-14) | `modules/loja/` | Preço em centavos. A saída de estoque é um `UPDATE` condicional (nunca negativo, mesmo com vendas simultâneas). Encomenda só avança (aberta → fechada → entregue). Materiais com empréstimo e devolução. Cada atlética só vê a própria loja. |

Lista completa de endpoints: [`api/README.md`](../api/README.md).

---

## 8. Testes

```bash
cd api
npm test        # aplica as migrations no banco ifesportes_test e roda Vitest + Supertest
```

73 testes em 11 arquivos:

| Arquivo | Cobre |
|---|---|
| `tests/regras.test.ts` | CPF (dígito verificador), e-mail institucional, conflito de horário (casos-limite), formatação de dias. |
| `tests/auth.test.ts` | Cadastro (Argon2id, mass assignment, erros por campo, duplicidade), OTP (bloqueio após 5 erros, só hash no banco, intervalo de reenvio), login (mensagem igual, rate limit), JWT (HS256, 15 min, cookie httpOnly/SameSite/Path), token adulterado e `alg: none`, rotação e reuso do refresh, logout, recuperação de senha. |
| `tests/inscricoes.test.ts` | PENDENTE com protocolo, 401/403/400, fila com posição, RN-02, mesma modalidade, **concorrência** (4 alunos × 1 vaga), cancelamento → promoção → confirmação → homologação, expiração do prazo, IDOR, `/minhas`. |
| `tests/turmas.test.ts` | Cadastro de turma pelo ADMIN (+ auditoria), 403 para outros papéis, validações, conflito de espaço, edição de turma (código estável, horário e conflito revalidados), aumento de capacidade promove a fila, cadastro de modalidade, inscrições encerradas (409), troca de papel exige atlética e revoga sessões. |
| `tests/presencas.test.ts` | Check-in na janela e uma vez, chamada (403, data futura, dia sem aula), **RN-07 completo** (alerta → desligamento → promoção da fila), justificativa, regra de 24h do cancelamento. |
| `tests/torneios.test.ts` | Chave com byes, pontos corridos, classificação; fluxo atlética → inscrição → aprovação → chave → homologação; RN-03 com antes/depois; RN-08; torneio individual. |
| `tests/passaporte.test.ts` | Frequência, histórico, medalha de campeão, conquistas, ranking mensal com nome abreviado; passaporte exclusivo do aluno. |
| `tests/noticias.test.ts` | Rascunho invisível, publicação, edital/destaque só da coordenação, destaque único, anexo `javascript:` recusado, edição alheia bloqueada. |
| `tests/relatorios.test.ts` | CSV (separador, BOM, aspas, CSV injection), indicadores conferem com a base, exportação só ADMIN e auditada, anonimização de inscritos/fila (`?anonimizar=true`). |
| `tests/espacos.test.ts` | Cadastro só ADMIN, conflito com aula e com reserva, grade semanal, data passada, cancelamento por dono/ADMIN. |
| `tests/loja.test.ts` | Estoque nunca negativo e alerta de mínimo, isolamento entre atléticas, transições da encomenda, empréstimo/devolução, aluno sem acesso. |

O CI (`.github/workflows/ci.yml`, job `api`) sobe um PostgreSQL como serviço e roda typecheck, testes e build a cada push e PR.
