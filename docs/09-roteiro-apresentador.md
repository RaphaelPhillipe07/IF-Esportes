# Roteiro do apresentador — IF Esportes

**Projeto:** IF Esportes — Plataforma de Esportes e Gestão Atlética do IFAL Campus Maceió
**Atividade:** Apresentação do TAP e demonstração do sistema (BSI)
**Duração-alvo:** até 10 minutos (ajuste se o professor definir outro limite)
**Deck de apoio:** [`docs/presentation/index.html`](presentation/index.html) · 12 slides
**Roteiro detalhado por item:** [`docs/07-roteiro-apresentacao.md`](07-roteiro-apresentacao.md)

> Este documento é o **runbook do apresentador**: o que abrir, o que falar, em que ordem e o que evitar.
> A apresentação em slides organiza a fala; a nota vem da **demonstração real do sistema + código**.
> Todos os integrantes devem falar.

---

## 1. O que o professor vai cobrar

A atividade exige que o vídeo contemple:

**TAP**
1. problema, objetivo e público-alvo;
2. linguagens, frameworks, banco e ferramentas, com justificativa;
3. principais etapas e entregas;
4. principais riscos e mitigação;
5. atividades, prazos e andamento;
6. modelo do banco (entidades, atributos e relacionamentos).

**Demonstração**
1. tela de autenticação;
2. método de autenticação (sessão/JWT/outro);
3. autorização e controle de acesso;
4. onde e como credenciais/token são armazenados;
5. segurança da implementação;
6. pelo menos um cadastro funcionando;
7. campos, validações e caminho até o banco;
8. trechos de código do cadastro;
9. principal funcionalidade em cenário real;
10. funcionamento na interface;
11. trechos de código das regras de negócio.

**Gravação/entrega**
- todos os integrantes participam;
- gravação de tela com sistema e código;
- não basta slide ou navegação: precisa demonstrar o software real;
- linguagem técnica, objetiva e organizada;
- link/arquivo no Google Classroom.

---

## 2. Antes de gravar (checklist de ambiente)

### 2.1 Subir o sistema integrado

```bash
# terminal 1 — banco e SMTP de teste
npm run infra:up

# terminal 2 — API limpa com seed
cd api
npm run db:reset
npm run dev

# terminal 3 — front integrado
cd ..
cp .env.example .env      # VITE_API_URL=/api
npm run dev               # http://localhost:5173
```

Deixe abertos, nesta ordem, para alternar com `Alt+Tab`:

1. **App** em `http://localhost:5173` (tela cheia, zoom 100%, 1920×1080).
2. **Mailpit** em `http://localhost:8025` (OTP).
3. **Prisma Studio** (`cd api && npm run db:studio`) na tabela `usuarios` e `sessoes`.
4. **VS Code** com os trechos de código já abertos (seção 6).
5. **Deck** `docs/presentation/index.html` (F11 para tela cheia).

Contas de demonstração (senha `Esportes@2026`):

| E-mail | Papel | Uso na demo |
|---|---|---|
| `marina.cavalcante@aluno.ifal.edu.br` | ALUNO | inscrição, conflito, fila |
| `thomas.pinheiro@aluno.ifal.edu.br` | ATLETICA | homologação/gestão |
| `carlos.roque@ifal.edu.br` | ADMIN | homologação, chamada, relatórios |

> Rode `npm run db:reset` imediatamente antes de gravar. A demo depende do estado inicial do seed.

### 2.2 Cuidados de gravação

- [ ] Fechar notificações, Slack/Discord/WhatsApp e abas pessoais.
- [ ] Não abrir `.env`, chaves, tokens reais, CPF real ou dados de terceiros.
- [ ] Fonte do editor em tamanho legível (16–18 px) e tema com contraste.
- [ ] Áudio testado; microfone sem ruído; todos os integrantes audíveis.
- [ ] Gravar a tela inteira, não só o slide.
- [ ] Rodar uma vez ensaiando os cliques; principal risco é a API/DB fora do ar.

---

## 3. Roteiro cronometrado (10 min)

| Tempo | Segmento | Na tela | Código/arquivo | Quem fala |
|---|---|---|---|---|
| 0:00–1:30 | Abertura, problema, objetivo, público | Home + slide 2 | — | Front-end / Orientação |
| 1:30–3:00 | Stack, etapas, riscos e andamento | Slides 3 e 4 | — | Back-end / Design |
| 3:00–4:30 | MER | `docs/06` e Prisma Studio | `schema.prisma` | Back-end |
| 4:30–6:00 | Autenticação, autorização e segurança | `/entrar`, DevTools | `tokens.ts`, `autenticacao.ts`, `seguranca.ts` | Back-end |
| 6:00–7:30 | Cadastro | `/entrar?tab=cadastro`, Mailpit, Prisma Studio | `auth.schemas.ts`, `auth.service.ts` | Front-end / QA |
| 7:30–9:00 | Inscrição em cenário real | `/app/modalidades`, `/app/inscricoes` | `inscricoes.service.ts`, `horario.ts`, `vagas.ts` | Front-end / QA |
| 9:00–10:00 | Fechamento | Slide 11/12 | — | Todos |

**Distribuição dos integrantes:** Front-end, Design/UX, Back-end, Qualidade/Testes e Orientação. Cada pessoa deve falar pelo menos uma vez. Se a equipe tiver menos integrantes, redistribua as falas sem deixar nenhum bloco sem apresentador.

---

## 4. Falas de abertura (0:00–1:30)

**O que dizer, em ordem:**

1. “O IF Esportes centraliza modalidades, turmas, inscrições, torneios e o passaporte esportivo do aluno do IFAL Campus Maceió.”
2. “O problema: hoje a informação está em murais, planilhas, grupos e inscrição presencial; não há visão única de vagas, horários e histórico.”
3. “O objetivo: uma plataforma web responsiva, com transparência de vagas e horários, inscrição sem burocracia e histórico esportivo.”
4. “O público: visitante, aluno-atleta, atlética e coordenação — quatro perfis com permissões diferentes.”
5. Cite o relato da Atlética Overclock: *“Só consegui me inscrever porque fui falar direto com o professor.”*

**Não leia o slide.** Use a Home e aponte os elementos (catálogo, torneio em destaque, indicadores).

---

## 5. TAP (1:30–4:30)

### 5.1 Stack e justificativas (1:30–2:20)

Diga o porquê, não só o nome:

- **React 19 + TypeScript + Vite** — componentes reutilizáveis, tipagem estática e build rápido; uma só linguagem no front e na API.
- **Tailwind + design tokens** — consistência visual e tema claro/escuro.
- **Node 22 + Express 5** — API REST organizada por domínio, fácil de explicar camada a camada.
- **PostgreSQL 17 + Prisma 7** — transações ACID, `SELECT … FOR UPDATE` para vagas, schema legível como MER e migrations versionadas.
- **Argon2id + JWT + refresh token** — senhas com hash forte, sessão curta e revogável.
- **Vitest + Supertest + GitHub Actions** — 73 testes de integração e CI.
- **Docker Compose + Mailpit + Prisma Studio** — ambiente reproduzível e inspeção do banco.

### 5.2 Etapas, prazos e andamento (2:20–2:50)

Percorra o roadmap: descoberta/protótipo → modalidades/vagas → torneios → perfil do atleta → QA/apresentação. Diga o que está concluído e o que está em andamento. Cite que o backend saiu de “próxima etapa” para entregue.

### 5.3 Riscos (2:50–3:00)

Não leia os oito; destaque os principais e a mitigação:

- **LGPD/dados pessoais** — RBAC, Argon2id, tokens em hash, consentimento, exportação anonimizável.
- **Disputa de vagas/duplicidade** — transação + `FOR UPDATE`, índices únicos parciais e teste de concorrência.
- **Prazo/carga do semestre** — sprints, MoSCoW, MVP de auth + inscrições.
- **Backup/operação** — dumps e restore antes de produção (risco residual assumido).
- **Governança de papéis** — RN-09 e matriz de permissões documentadas.
- **Disponibilidade da equipe** — marcos semanais e backup por módulo.

### 5.4 MER (3:00–4:30)

Abra `docs/06-modelo-de-dados.md` ou o Prisma Studio e explique:

- 23 tabelas em 7 grupos: identidade/acesso, catálogo/inscrições, presença, torneios, conteúdo, espaços, loja.
- **usuarios** (PK, CPF/matrícula/e-mail únicos, senha_hash, papel, consentimento);
- **sessoes** (hash do refresh, expiração, revogação);
- **modalidades → turmas → inscricoes** (1:N; aluno N:N turma via inscrição);
- **encontros → presencas** (frequência);
- **torneios → equipes ↔ atletas** (N:N), partidas/resultados.
- Constraints: índices únicos parciais, `CHECK` de horário, estoque e placar.

---

## 6. Demonstração (4:30–9:00)

### 6.1 Autenticação (4:30–5:30)

**Na tela:** abra `/entrar`, faça login com a Marina.

**Fale:**
- “O método é **JWT HS256 de 15 minutos** para acesso + **refresh token opaco** para renovar.”
- “O JWT fica **só em memória** no front; nunca em localStorage.”
- “O refresh fica em cookie **httpOnly, SameSite=Strict, Path=/api/auth**; o JavaScript não lê.”
- “No banco ficam apenas hashes: **Argon2id** para senha e **SHA-256** para OTP e refresh.”
- “O refresh é rotacionado; reutilizar um token antigo revoga todas as sessões.”
- “Senha errada e e-mail inexistente devolvem a mesma mensagem; há rate limit de 5 tentativas/15 min.”

**Mostre no DevTools:** Network → resposta do `/login` com `accessToken`; Application → Cookies → `ife_refresh` HttpOnly.

**Código para abrir:** `api/src/lib/tokens.ts`, `api/src/middlewares/autenticacao.ts`, `api/src/lib/seguranca.ts`.

### 6.2 Autorização (5:30–6:00)

- “O front tem `RotaProtegida`, mas isso é só experiência de uso. A segurança é no servidor.”
- “Toda rota privada passa por `autenticar` + `autorizar(...papeis)`; sem token → 401; papel errado → 403.”
- Faça ao vivo: logado como Marina, tente `/admin` → “Acesso negado”.
- Abra `api/src/modules/torneios/torneios.routes.ts` e mostre `autorizar('ADMIN','ATLETICA')`.
- Cite o controle por dono (aluno só cancela a própria inscrição) e o cadastro sem campo `papel` (mass assignment).

### 6.3 Cadastro (6:00–7:30)

1. Abra `/entrar?tab=cadastro`.
2. Mostre os campos e provoque erros: CPF inválido, e-mail `@gmail.com`, senha fraca.
3. Preencha um cadastro válido (dados fictícios) e envie.
4. Abra o **Mailpit**, mostre o OTP de 6 dígitos e explique: 10 min, 5 tentativas, reenvio após 60 s.
5. Digite o código e entre.
6. Abra o **Prisma Studio → usuarios** e mostre `senha_hash` começando com `$argon2id$`, `consentimento_em` e versão.
7. Abra `api/src/modules/auth/auth.schemas.ts` e `auth.service.ts`: validações Zod, duplicidade, hash, auditoria e criação.

**Fale:** “O caminho é `Entrar.tsx` → `authApi.cadastrar` → `POST /api/auth/cadastro` → controller (Zod) → service (duplicidade + Argon2id + OTP) → Prisma → PostgreSQL.”

### 6.4 Funcionalidade principal — inscrição (7:30–9:00)

**Cenário real (seed):** Marina já tem Voleibol (seg/qua 17h–19h) e Atletismo (ter/qui 06h30–07h30).

1. Abra `/app/modalidades` e escolha **Natação · Turma B** (seg/qua 18h) → tente inscrever.
   - **Esperado:** erro de conflito de horário (RN-02), com dia/horário.
2. Escolha **Natação · Turma C** (sábado) → inscreva.
   - **Esperado:** status **PENDENTE** + protocolo; vaga contabilizada.
3. Abra **Futsal** (lotado) → entre na fila.
   - **Esperado:** status **FILA** com posição.
4. Abra `/app/inscricoes` e mostre abas/status, protocolo e posição.
5. (Opcional) Saia, entre como **Carlos (ADMIN)** e homologue a inscrição da Marina; volte e mostre **ATIVA**.
6. Abra `api/src/modules/inscricoes/inscricoes.service.ts` e explique:
   - transação com `SELECT … FOR UPDATE`;
   - conflito por `horariosConflitam`;
   - `PENDENTE`/`FILA` conforme capacidade;
   - promoção da fila e 24 h para confirmar;
   - auditoria.
7. Cite o teste de concorrência (4 alunos × 1 vaga) em `api/tests/inscricoes.test.ts`.

---

## 7. Fechamento (9:00–10:00)

- Equipe: cada integrante aparece/fala; funções do slide 11.
- Links: site publicado, galeria `/galeria`, repositório GitHub.
- Entrega: vídeo no **Google Classroom** (link ou arquivo, conforme o professor).
- Frase final: “O esporte do campus em um só lugar.”

---

## 8. Perguntas prováveis do professor

| Pergunta | Resposta curta |
|---|---|
| Por que JWT + refresh? | Access curto reduz janela de vazamento; refresh revogável e rotacionado permite logout/expiração sem manter sessão longa no front. |
| Onde o token fica armazenado? | Access só em memória (`src/lib/api.ts`); refresh em cookie httpOnly; no banco apenas hashes. |
| Por que Argon2id? | Recomendação OWASP; memory-hard, com salt e parâmetros de custo. |
| Como a autorização funciona? | `autenticar` valida JWT; `autorizar(...papeis)` checa o papel no servidor; front é só UX; 401/403. |
| Como evitam vaga duplicada/overbooking? | Transação com `FOR UPDATE`, índice único parcial para inscrição viva e testes de concorrência. |
| O que é mock e o que é real? | No modo integrado (`VITE_API_URL`) tudo usa API/PostgreSQL. O site publicado (`if-esportes.onrender.com`) roda nesse modo; sem `VITE_API_URL`, o app volta ao protótipo/mock. |
| Onde está hospedado? | Front e API no Render, banco PostgreSQL no Neon e e-mail pelo Brevo, todos no plano gratuito (`docs/10`). |
| O que falta? | Backup agendado, validação com usuários, upload de arquivos e alguns itens fora do escopo (`docs/06` §4). |
| Como tratam LGPD? | Consentimento versionado, minimização, RBAC, sem CPF em listagens, exportação anonimizável e logs sem dados sensíveis. |
| Como sabem que funciona? | 73 testes Vitest/Supertest, CI com PostgreSQL, typecheck e build. |

---

## 9. Plano B e problemas comuns

| Problema | Ação |
|---|---|
| API não responde | Verifique `api` rodando em `:3000`, `.env` com `VITE_API_URL=/api` e Postgres em `:5433`. |
| Login falha | Rode `db:reset`; confira a senha `Esportes@2026` e se o e-mail foi verificado. |
| OTP não chega | Confira Mailpit em `http://localhost:8025` e SMTP em `:1025`. |
| Banco vazio/estado errado | `cd api && npm run db:reset` antes de gravar. |
| Porta ocupada | Encerre o processo antigo ou ajuste a porta; não grave com dois servidores concorrentes. |
| Sem Docker | Use um PostgreSQL local e ajuste `DATABASE_URL`; sem banco, não há demo real. |
| Falha na demo | Mostre o código/testes e explique; **não simule** resultado que o sistema não produziu. |

---

## 10. Checklist final

Antes de gravar:
- [ ] `infra:up`, `db:reset`, API e front integrado rodando.
- [ ] Mailpit e Prisma Studio abertos.
- [ ] VS Code com os arquivos da seção 6 abertos.
- [ ] Deck em tela cheia e app em 1920×1080.
- [ ] Ensaio dos cliques e do tempo.

Durante:
- [ ] Todos os integrantes falam.
- [ ] Tela do computador visível; sistema real e código.
- [ ] Autenticação, método, autorização, armazenamento e segurança explicados.
- [ ] Cadastro com validações e persistência mostrado.
- [ ] Inscrição em cenário real (conflito, vaga, fila) demonstrada.
- [ ] Nenhum segredo/dado real exposto.
- [ ] Tempo ≤ 10 min.

Depois:
- [ ] Link/arquivo do vídeo no Google Classroom.
- [ ] Conferir áudio, tela e legibilidade do código.
- [ ] Guardar o link no README/TAP se solicitado.

---

## 11. Mapa de arquivos para abrir

| Assunto | Arquivo |
|---|---|
| Deck | `docs/presentation/index.html` |
| Roteiro detalhado | `docs/07-roteiro-apresentacao.md` |
| Requisitos e RN | `docs/01-requisitos.md` |
| Backend e segurança | `docs/05-backend-e-seguranca.md` |
| MER | `docs/06-modelo-de-dados.md` e `api/prisma/schema.prisma` |
| Riscos | `docs/08-riscos.md` |
| Auth | `api/src/lib/tokens.ts`, `api/src/lib/seguranca.ts`, `api/src/middlewares/autenticacao.ts`, `api/src/modules/auth/auth.schemas.ts`, `auth.service.ts` |
| Inscrição | `api/src/modules/inscricoes/inscricoes.service.ts`, `vagas.ts`, `api/src/lib/horario.ts` |
| Testes | `api/tests/auth.test.ts`, `api/tests/inscricoes.test.ts`, `api/tests/regras.test.ts` |
