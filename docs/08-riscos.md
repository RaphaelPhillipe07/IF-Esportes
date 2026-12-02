# Gestão de riscos e mitigações

**Projeto:** IF Esportes — Plataforma de Esportes e Gestão Atlética do IFAL Campus Maceió
**Disciplina:** Projeto Integrador em Sistemas de Informação
**Fonte:** TAP — Termo de Abertura do Projeto, seção 8 (“Gestão de Riscos e Mitigações — alinhado ao DAMA-DMBOK”)
**Verificação:** branch `feat/backend-api`, commit `6039c0a` · 02/12/2026

> Este documento **reproduz a matriz de riscos do TAP** e registra o que está efetivamente
> implementado no repositório. Onde a prática diverge do que foi declarado no TAP, a
> justificativa está na seção 3. O documento não altera o TAP; ele documenta a leitura da
> equipe para a apresentação e para a homologação.

Legenda de status usada na seção 2:

| Status | Significado |
|---|---|
| ✅ Implementado | A mitigação existe e pode ser demonstrada no código ou na infraestrutura |
| 🟡 Parcial | Parte da mitigação existe; o restante depende de processo ou de etapa futura |
| ⏳ Pendente | A mitigação ainda não foi implementada |
| 📋 Processo | Mitigação organizacional, sem artefato executável no repositório |

---

## 1. Matriz de riscos do TAP

| ID | Área DMBOK / Projeto | Risco identificado | Impacto | Ação de mitigação prevista |
|---|---|---|---|---|
| R-01 | Data Storage & Operations | Perda de histórico de inscrições ou corrupção do banco após falha de servidor | Alto | Execução de dumps automáticos (`pg_dump`) diários com versionamento em armazenamento em nuvem |
| R-02 | Data Security & Privacy | Exposição indevida de dados cadastrais de estudantes e atletas (violação da LGPD) | Crítico | Controle de acesso baseado em papéis (RBAC), anonimização de dados em relatórios públicos e hash de senhas |
| R-03 | Data Quality | Registros duplicados de alunos em uma mesma competição ou turma esportiva | Médio | Constraints rígidas de unicidade (`UNIQUE` em e-mail/id + torneio/modalidade) e sanitização de dados no backend |
| R-04 | Data Governance | Divergência sobre quem pode validar resultados de jogos e autorizar turmas | Médio | Definição clara no sistema dos papéis: apenas a Coordenação/Atlética homologa resultados e horários (RN-05) |
| R-05 | Gestão do Cronograma | Atraso nas entregas decorrente da carga de outras disciplinas do semestre | Alto | Ciclos semanais (sprints curtas), reuniões de alinhamento e priorização do MVP (Mínimo Produto Viável) |
| R-06 | Capacitação Técnica | Dificuldade da equipe na curva de aprendizado da stack adotada | Médio | Divisão de tarefas por afinidade, programação em pares (*pair programming*) e uso de bibliotecas consolidadas |
| R-07 | Disponibilidade da Equipe | Imprevistos pessoais, faltas em reuniões ou desigualdade na divisão de tarefas | Médio | Marcos intermediários semanais e divisão clara de responsabilidades entre os integrantes |
| R-08 | Engajamento do Stakeholder | Baixa disponibilidade da Coordenação/Atlética para validar dados reais de modalidades e horários | Alto | Agendamento antecipado de reuniões de validação e uso de dados fictícios temporários para não bloquear o desenvolvimento |

---

## 2. Situação na prática

| ID | Status | Evidência no repositório | Lacuna |
|---|---|---|---|
| R-01 | ⏳ Pendente | `api/prisma/migrations/` e `api/prisma/seed.ts` permitem recriar o banco de demonstração; `infra/docker-compose.yml` usa volume persistente | Não existe script de `pg_dump`, agendamento, armazenamento em nuvem nem teste de restauração. O item 8 de `docs/04` §14 (“configurar backup”) segue aberto |
| R-02 | ✅ Implementado | RBAC em `api/src/middlewares/autenticacao.ts`; Argon2id em `api/src/lib/seguranca.ts`; refresh token só em hash; consentimento LGPD versionado em `auth.service.ts`; máscara em `api/src/lib/anonimizacao.ts` e `?anonimizar=true` nas listas/exportações de inscritos e fila | Relatórios seguem exclusivos de ADMIN e a máscara é opt-in (`RelatoriosIntegrado.tsx`). Execução dos testes depende do Postgres/CI |
| R-03 | ✅ Implementado | Índices únicos em `api/prisma/migrations/`: `usuarios` (cpf, matricula, email), inscrição viva por aluno/turma, `equipe_atletas` por modalidade, `participacoes_individuais` por torneio, `torneio_equipes` por torneio; validação Zod nas rotas e Prisma parametrizado | — |
| R-04 | ✅ Implementado (errata do TAP pendente) | Homologação de resultado: ADMIN e ATLETICA (`torneios.routes.ts`), com justificativa e log (RN-03). Homologação de inscrição: ADMIN e ATLETICA (`inscricoes.routes.ts`). Grade oficial: somente ADMIN (`modalidades.routes.ts`). RN-09 em `docs/01` e `src/data/rastreabilidade.ts`; matriz em `docs/05`; testes de 403 em `turmas.test.ts` e `torneios.test.ts` | O TAP ainda chama essa regra de “RN-05”; falta a errata no documento oficial |
| R-05 | 📋 Processo | Roadmap por sprints em `docs/04` §12; priorização MoSCoW em `docs/01` §6; PR + CI em `.github/workflows/ci.yml` | Não há registro versionado das reuniões semanais; a evidência é o histórico de commits/PRs e as entregas por etapa |
| R-06 | 🟡 Parcial | Bibliotecas consolidadas no `package.json` (React, Express, Prisma, Zod, Vitest); tipagem estrita; documentação em `docs/`; revisão por PR no DoD (`docs/04` §10) | *Pair programming* e divisão por afinidade não são registrados no repositório |
| R-07 | 📋 Processo | DoD com PR revisado, CI obrigatório e documentação (`docs/04` §10); branches e entregas por etapa | Marcos semanais e divisão de responsabilidades não têm artefato versionado |
| R-08 | 🟡 Parcial | Roteiro de validação em `docs/validacao/roteiro-testes.txt`; seed e modo mockado (`VITE_API_URL` ausente) permitem desenvolver sem os dados oficiais; `docs/07` aponta as pendências de validação | As sessões de validação ainda não foram registradas em `docs/validacao/` e a transcrição da entrevista citada em `docs/01` §8 (`docs/rf-aluna/…`) não existe no repositório |

---

## 3. Divergências entre o TAP e a prática

### 3.1 R-01 — backup diário em nuvem não implementado

O TAP prevê dumps automáticos com `pg_dump` e versionamento em nuvem. Na prática:

- a API e o banco rodam **apenas localmente** (Docker Compose). O próprio README classifica
  “Hospedagem da API e do banco” como **fora do escopo** desta entrega;
- sem servidor de produção, não há rotina agendada de dump nem destino de nuvem para versioná-lo;
- migrations e seed garantem **reprodutibilidade do ambiente de demonstração**, mas **não
  substituem backup** do histórico real de inscrições.

**Justificativa:** a mitigação pressupõe implantação em servidor, etapa que não faz parte do
escopo acadêmico atual. O risco permanece aberto e está registrado como pendência no
`docs/04` §14 (item 8). Antes de qualquer uso real, é necessário criar o script de dump,
o agendamento, o destino criptografado e um teste de restauração.

### 3.2 R-02 — anonimização implementada nas exportações; relatórios seguem internos

O TAP cita “anonimização de dados em relatórios públicos”. Na prática:

- **não existem relatórios públicos**: todas as rotas de `/api/relatorios` exigem `ADMIN`
  (`relatorios.routes.ts`);
- o painel da coordenação expõe **apenas indicadores agregados** (ocupação, fila, totais);
- as listas e exportações de inscritos/fila aceitam `anonimizar=true`, que mascara nome e
  matrícula (`api/src/lib/anonimizacao.ts`); a tela de relatórios ganhou o checkbox
  “Anonimizar dados”. Sem o parâmetro, o CSV completo continua disponível para uso interno.

**Justificativa:** o escopo de relatórios foi fechado como **interno da coordenação** (RF-07 e
RF-08), então a exposição é reduzida por RBAC e a anonimização é uma escolha explícita no
export. A parte “pública” do TAP não se aplica a esta entrega; se um dia existir, o mesmo
mascaramento deve ser o padrão, não uma opção.

### 3.3 R-04 — papéis de homologação e de horários foram separados

O TAP diz que “apenas a Coordenação/Atlética homologa resultados e horários (RN-05)”. Na
prática, a matriz de permissões é:

| Ação | ADMIN | ATLETICA | ALUNO |
|---|---|---|---|
| Criar/editar modalidade, turma e horário | ✅ | ❌ | ❌ |
| Homologar inscrição em turma | ✅ | ✅ | ❌ |
| Homologar/corrigir resultado de partida | ✅ | ✅ | ❌ |
| Criar atlética e alterar papéis | ✅ | ❌ | ❌ |
| Reservar espaço | ✅ | ✅ | ❌ |

Duas divergências pontuais, já formalizadas no repositório:

1. **Horários:** a atlética **não** cria nem altera turmas/horários; isso é exclusivo da
   coordenação. A justificativa é separação de funções e prevenção de conflito de espaço e de
   instrutor — a coordenação responde pela grade oficial, e a atlética opera equipes, torneios,
   reservas e homologações.
2. **Código da regra:** a matriz acima foi formalizada como **RN-09 — Homologação e grade
   oficial** em `docs/01` §4 e em `src/data/rastreabilidade.ts`. A **RN-05** continua sendo
   “Criação de atlética e permissões”. O TAP ainda usa “RN-05” para homologação; a correção
   pendente é uma **errata no TAP**, não uma mudança de código.

**Justificativa:** a intenção do TAP — evitar divergência sobre quem valida — foi atendida com
uma matriz explícita, aplicada no servidor e coberta por testes de 403 (`turmas.test.ts` e
`torneios.test.ts`). Falta apenas alinhar a redação/numeração no documento oficial do TAP.

### 3.4 R-08 — validação com stakeholders ainda não registrada

O TAP prevê reuniões antecipadas e dados fictícios temporários. Na prática:

- o **uso de dados fictícios** foi adotado: `api/prisma/seed.ts` e o modo mockado do front
  permitem desenvolver e demonstrar sem os dados oficiais;
- o **roteiro de validação** existe (`docs/validacao/roteiro-testes.txt`), mas as sessões ainda
  não foram aplicadas nem registradas — o roadmap de `docs/04` §12 mantém “VALIDAÇÃO” como 🔄;
- a entrevista citada em `docs/01` §8 aponta para `docs/rf-aluna/requisitos-extraidos.md`, que
  não está versionado.

**Justificativa:** a mitigação de “não bloquear o desenvolvimento” foi cumprida com seed/mocks.
A parte de engajamento formal (reuniões e registro) está dentro da janela Nov–Dez e permanece
como pendência, não como divergência de implementação.

---

## 4. Riscos residuais e ações recomendadas

| ID | Risco residual | Ação recomendada | Onde registrar |
|---|---|---|---|
| R-01 | Sem backup nem restauração testada | Criar `scripts/backup.sh` com `pg_dump`, agendamento e teste de restore; definir destino criptografado antes de qualquer implantação | `docs/04` §14, item 8 |
| R-02 | Máscara opt-in implementada; falta validar e padronizar | Rodar os testes no CI/Postgres e definir que exportações externas saiam com `anonimizar=true` por padrão | `docs/04` §11 e `docs/05` |
| R-04 | Código e docs alinhados pela RN-09; TAP desatualizado | Emitir errata no TAP trocando “RN-05” por “RN-09” | `docs/01` §4 e TAP |
| R-05 / R-07 | Cerimônias e divisão de tarefas sem registro | Versionar atas curtas ou usar GitHub Projects/Milestones como evidência | `docs/04` §6 |
| R-06 | *Pair programming* não comprovado | Registrar as duplas por sprint no PR ou em ata | `docs/04` §10 |
| R-08 | Validação não aplicada | Executar o roteiro com 5–8 participantes e arquivar os resultados | `docs/validacao/` |

---

## 5. Implementação realizada e propostas

R-02 e R-04 foram implementados nesta branch em 02/12/2026 (código, testes e documentação).
Os testes foram adicionados, mas a execução depende de PostgreSQL — rodam no CI ou com
`npm run infra:up && cd api && npm test`. R-05, R-06 e R-07 seguem como propostas de processo.

### 5.1 R-02 — anonimização de exportações (implementado)

**Objetivo:** permitir compartilhar relatórios sem expor nome completo e matrícula.

1. `api/src/lib/anonimizacao.ts`:
   - `mascararNome("Marina Cavalcante")` → `"Marina C."`;
   - `mascararMatricula("2023110405")` → `"202***05"`;
   - `anonimizarPessoa(linha)` aplica as duas e preserva modalidade, turma, horário, status e data.
2. `api/src/modules/relatorios/relatorios.routes.ts` aceita `?anonimizar=true` em
   `GET /inscritos`, `GET /fila`, `GET /exportar/inscritos` e `GET /exportar/fila`.
   O parâmetro usa `enum` (`true|false|1|0`) para não tratar a string `"false"` como verdadeira.
3. O CSV anonimizado troca o cabeçalho para `Aluno (anonimizado)` / `Matrícula (anonimizada)`;
   a auditoria registra `detalhes: { anonimizado: true }` sem os valores originais.
4. `RelatoriosIntegrado.tsx` ganhou o checkbox **“Anonimizar dados”**, que só envia o
   parâmetro para inscritos e fila. O modo protótipo segue intacto.
5. Testes: unidade das funções e integração cobrindo inscritos, fila, CSV e auditoria em
   `api/tests/relatorios.test.ts`; exportação sem o parâmetro continua completa.

**Critério de aceite atendido:** um CSV gerado com `anonimizar=true` não contém nome completo
nem matrícula completa, e a auditoria registra a versão anonimizada.

### 5.2 R-04 — separar homologação de grade oficial (RN-09, implementado)

**Objetivo:** eliminar a divergência de numeração e deixar a matriz de permissões explícita.

1. `docs/01-requisitos.md` §4 ganhou **RN-09 — Homologação e grade oficial**:
   resultados e inscrições (ADMIN/ATLETICA), grade oficial (somente ADMIN), atléticas e
   papéis (somente ADMIN).
2. **RN-05** continua como “Criação de atlética e permissões”; o `docs/08` registra que o
   TAP usava “RN-05” para homologação — pendente apenas a errata no TAP.
3. `src/data/rastreabilidade.ts` ganhou a RN-09 e as telas de painel da atlética, gestão de
   torneio, torneios da atlética e modalidades/turmas passaram a referenciá-la.
4. Testes de autorização:
   - `api/tests/turmas.test.ts`: ALUNO e ATLETICA recebem **403** em `POST` e `PATCH /turmas`;
   - `api/tests/torneios.test.ts`: ALUNO recebe **403** e ATLETICA recebe **200** ao homologar.
5. `docs/05` §4 ganhou as linhas de homologação na matriz de permissões e a explicação da RN-09.

**Critério de aceite atendido no repositório:** as rotas de escrita têm teste de papel, e
`docs/01`, `docs/05`, `docs/08` e a rastreabilidade usam a mesma matriz. Falta a errata do TAP.

### 5.3 R-05 — cronograma com evidência versionada

**Objetivo:** tornar o acompanhamento semanal auditável, sem depender de memória da equipe.

1. Criar `docs/09-gestao-do-projeto.md` com:
   - calendário de sprints (datas de início/fim) e marcos;
   - quadro de prioridades MoSCoW ligado ao MVP (`docs/01` §6);
   - limite de WIP (2 itens por integrante) e reserva de 20% do prazo para imprevistos;
   - pauta fixa da reunião semanal (15 min): feito / próximo / bloqueio;
   - registro semanal em tabela (data, participantes, decisões, riscos revisados).
2. No GitHub, criar **um Milestone por sprint** e uma issue por tarefa, com responsável e
   estimativa; todo PR referencia a issue.
3. Manter o CI como porteiro do PR (typecheck + testes + build) e revisar `docs/08` uma vez
   por mês ou quando um risco mudar de status.

**Critério de aceite:** toda issue aberta tem milestone e responsável; existe uma linha por
semana no registro de acompanhamento.

### 5.4 R-06 — capacitação e redução de concentração de conhecimento

**Objetivo:** diminuir a dependência de uma pessoa por módulo.

1. Criar `docs/onboarding.md`: visão das duas partes (front/API), comandos, variáveis,
   fluxo de auth, onde ficam as regras de inscrição e como rodar em modo protótipo e
   integrado.
2. Criar `docs/adr/` com decisões arquiteturais curtas: `0001-stack.md` (React/Express/
   PostgreSQL/Prisma), `0002-autenticacao.md` (JWT + refresh httpOnly), `0003-inscricoes.md`
   (transação + `FOR UPDATE`). Nova dependência só entra com ADR.
3. Registrar no `docs/09` a escala de *pair programming* (duplas rotativas por sprint) e
   uma sessão semanal de 30 min de troca técnica.
4. Manter o checklist de PR (`docs/04` §5) como revisão obrigatória por outro integrante.

**Critério de aceite:** um integrante novo consegue subir o ambiente seguindo o onboarding;
cada módulo tem pelo menos duas pessoas que já mexeram nele.

### 5.5 R-07 — disponibilidade e divisão de responsabilidades

**Objetivo:** explicitar quem cobre cada área quando alguém falta.

1. Incluir no `docs/09` uma matriz RACI por módulo (auth, inscrições, presenças, torneios,
   relatórios, espaços, loja, front), com **responsável** e **backup**.
2. Adotar check-in assíncrono semanal na issue da sprint (feito / próximo / bloqueio),
   reduzindo a dependência de reunião presencial.
3. Definir calendário de indisponibilidade (provas, viagens) no início de cada sprint e
   ajustar a capacidade planejada.
4. Nenhuma issue crítica sem responsável; ao assumir duas frentes, o backup assume a
   segunda.

**Critério de aceite:** cada módulo tem responsável e backup nomeados; o check-in da semana
está registrado.

### Ordem sugerida

| Ordem | Item | Esforço | Depende de |
|---|---|---|---|
| 1 | R-04 (RN-09 + testes de papel) | Baixo | — |
| 2 | R-02 (anonimização + testes) | Médio | — |
| 3 | R-05/R-06/R-07 (docs/09, onboarding, ADRs, GitHub) | Baixo/médio | Equipe definir datas e responsáveis |

---

## 6. Referências

- `docs/01-requisitos.md` — RF, RNF, RN e matriz de rastreabilidade.
- `docs/04-repositorio-e-processo.md` — processo, CI, segurança e roadmap.
- `docs/05-backend-e-seguranca.md` — RBAC, Argon2id, JWT e camadas de segurança.
- `docs/06-modelo-de-dados.md` — MER e constraints do banco.
- `docs/07-roteiro-apresentacao.md` — roteiro da demonstração e apontamentos TAP × repositório.
- `api/prisma/schema.prisma` e `api/prisma/migrations/` — fonte da verdade das constraints.
