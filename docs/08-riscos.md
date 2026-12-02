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
| R-02 | 🟡 Parcial | RBAC em `api/src/middlewares/autenticacao.ts`; Argon2id em `api/src/lib/seguranca.ts`; refresh token só em hash; consentimento LGPD versionado em `auth.service.ts` | Não há anonimização automática: o painel usa números agregados, mas o CSV de inscritos/fila (ADMIN) exporta nome e matrícula |
| R-03 | ✅ Implementado | Índices únicos em `api/prisma/migrations/`: `usuarios` (cpf, matricula, email), inscrição viva por aluno/turma, `equipe_atletas` por modalidade, `participacoes_individuais` por torneio, `torneio_equipes` por torneio; validação Zod nas rotas e Prisma parametrizado | — |
| R-04 | 🟡 Parcial | Homologação de resultado: ADMIN e ATLETICA (`torneios.routes.ts`), com justificativa e log (RN-03). Homologação de inscrição: ADMIN e ATLETICA (`inscricoes.routes.ts`) | Turmas e horários são criados/editados **somente por ADMIN** (`modalidades.routes.ts`); a atlética não autoriza horários. O código `RN-05` em `docs/01` trata de criação de atlética, não de homologação — ver justificativa 3.3 |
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

### 3.2 R-02 — anonimização existe como política, não como recurso automático

O TAP cita “anonimização de dados em relatórios públicos”. Na prática:

- **não existem relatórios públicos**: todas as rotas de `/api/relatorios` exigem `ADMIN`
  (`relatorios.routes.ts`);
- o painel da coordenação expõe **apenas indicadores agregados** (ocupação, fila, totais);
- as exportações CSV de inscritos e fila contêm **nome e matrícula** e são restritas a ADMIN,
  com registro de auditoria a cada download.

**Justificativa:** o escopo de relatórios foi fechado como **interno da coordenação** (RF-07 e
RF-08), o que reduz a exposição por RBAC em vez de anonimização. A parte “pública” do TAP não
se aplica a esta entrega. Se algum relatório for divulgado externamente, a anonimização
precisará ser feita no export (ou o CSV não deve sair do ambiente administrativo).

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

Duas divergências puntuais:

1. **Horários:** a atlética **não** cria nem altera turmas/horários; isso é exclusivo da
   coordenação. A justificativa é separação de funções e prevenção de conflito de espaço e de
   instrutor — a coordenação responde pela grade oficial, e a atlética opera equipes, torneios,
   reservas e homologações.
2. **Código da regra:** no `docs/01` §4, **RN-05** é “Criação de atlética e permissões”, e não
   “quem homologa resultados/horários”. O TAP usa o mesmo código para outra regra. A
   homologação de resultado, na prática, é protegida pela **RN-03** (resultado homologado é
   imutável sem justificativa) e pelo RBAC das rotas.

**Justificativa:** a intenção do TAP — evitar divergência sobre quem valida — foi atendida com
uma matriz explícita e aplicada no servidor. A redação e a numeração das regras precisam ser
alinhadas entre TAP e `docs/01` na próxima revisão (sugestão: renumerar a regra de homologação
ou corrigir a referência no TAP).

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
| R-02 | Exportações com dados pessoais | Definir política de anonimização para uso externo e, se necessário, gerar versão mascarada do CSV | `docs/04` §11 e `docs/05` |
| R-04 | Numeração/redação divergente da RN-05 | Alinhar TAP e `docs/01`: separar a regra de homologação da regra de criação de atlética | `docs/01` §4 e TAP |
| R-05 / R-07 | Cerimônias e divisão de tarefas sem registro | Versionar atas curtas ou usar GitHub Projects/Milestones como evidência | `docs/04` §6 |
| R-06 | *Pair programming* não comprovado | Registrar as duplas por sprint no PR ou em ata | `docs/04` §10 |
| R-08 | Validação não aplicada | Executar o roteiro com 5–8 participantes e arquivar os resultados | `docs/validacao/` |

---

## 5. Implementação proposta

As propostas abaixo são incrementais e cabem na branch `feat/backend-api`. R-02 e R-04
exigem código e testes; R-05, R-06 e R-07 são mecanismos de processo, com artefatos
versionados para deixarem evidência.

### 5.1 R-02 — anonimização de exportações (código + teste)

**Objetivo:** permitir compartilhar relatórios sem expor nome completo e matrícula.

1. Criar `api/src/lib/anonimizacao.ts` com funções puras:
   - `mascararNome("Marina Cavalcante")` → `"Marina C."` (primeiro nome + iniciais dos sobrenomes);
   - `mascararMatricula("2023110405")` → `"202***05"` (preserva prefixo e sufixo para conferência);
   - `anonimizarInscricao(linha)` aplica as duas e mantém modalidade, turma, horário, status e data.
2. Em `api/src/modules/relatorios/relatorios.routes.ts`, aceitar `anonimizar=true` (Zod
   `z.coerce.boolean().default(false)`) em:
   - `GET /api/relatorios/inscritos`
   - `GET /api/relatorios/fila`
   - `GET /api/relatorios/exportar/inscritos`
   - `GET /api/relatorios/exportar/fila`
3. No CSV anonimizado, trocar o cabeçalho para deixar explícito
   (`Aluno (anonimizado)`, `Matrícula (anonimizada)`) e registrar na auditoria
   `detalhes: { anonimizado: true, tipo }` — sem gravar os valores originais.
4. No front (`RelatoriosIntegrado.tsx`), adicionar um checkbox **“Anonimizar dados
   pessoais”** ao lado do botão de exportar; padrão desligado para uso interno, ligado
   quando o destino for externo. Manter o modo protótipo intacto.
5. Testes em `api/tests/relatorios.test.ts`:
   - exportação anonimizada **não contém** nome completo nem matrícula completa;
   - exportação normal continua igual;
   - aluno/atlética recebem 403 (rota segue exclusiva de ADMIN).

**Critério de aceite:** um CSV gerado com `anonimizar=true` não permite identificar o
aluno por nome ou matrícula, e a auditoria registra a versão anonimizada.

### 5.2 R-04 — separar homologação de grade oficial (RN-09)

**Objetivo:** eliminar a divergência de numeração e deixar a matriz de permissões explícita.

1. Em `docs/01-requisitos.md` §4, criar **RN-09 — Homologação e grade oficial**:
   - resultados de partida: ADMIN e ATLETICA, com justificativa para alterar resultado
     homologado (RN-03);
   - inscrições em turma: ADMIN e ATLETICA;
   - modalidades, turmas e horários: **somente ADMIN**;
   - atléticas e papéis: somente ADMIN.
2. Manter **RN-05** como “Criação de atlética e permissões” e registrar no `docs/08` que o
   TAP usava “RN-05” para homologação — corrigir a referência no TAP ou tratar como errata.
3. Atualizar `src/data/rastreabilidade.ts` para mapear as telas de gestão de torneio e de
   modalidades à RN-09 (e não à RN-05).
4. Reforçar os testes de autorização:
   - `api/tests/turmas.test.ts`: ATLETICA recebe **403** em `POST/PATCH /turmas`;
   - `api/tests/torneios.test.ts`: ALUNO recebe **403** e ATLETICA recebe **200** ao
     homologar partida.
5. Adicionar a matriz de permissões ao `docs/05` §2 (ou seção própria), para a banca
   conseguir conferir papel por papel.

**Critério de aceite:** nenhuma rota privada fica sem teste de papel, e TAP, `docs/01`,
`docs/05` e `docs/08` usam a mesma matriz.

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
