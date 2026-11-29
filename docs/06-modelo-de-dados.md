# Modelo de dados (MER)

**Projeto:** IF Esportes · **SGBD:** PostgreSQL 17 · **ORM:** Prisma 7
**Versão:** 1.0 · 29/11/2026
**Fonte da verdade:** [`api/prisma/schema.prisma`](../api/prisma/schema.prisma) + migrations em [`api/prisma/migrations/`](../api/prisma/migrations/)

> O diagrama abaixo é o modelo **implementado** no MVP da API. A seção 4 mostra como o modelo cresce para cobrir torneios, equipes, presença, espaços e loja, que hoje só existem no front com dados de demonstração.

---

## 1. Diagrama entidade-relacionamento

```mermaid
erDiagram
    USUARIOS ||--o{ CODIGOS_VERIFICACAO : "recebe"
    USUARIOS ||--o{ SESSOES : "abre"
    USUARIOS ||--o{ INSCRICOES : "solicita"
    USUARIOS ||--o{ INSCRICOES : "homologa"
    USUARIOS |o--o{ LOGS_AUDITORIA : "executa"
    MODALIDADES ||--|{ TURMAS : "oferece"
    TURMAS ||--o{ INSCRICOES : "recebe"

    USUARIOS {
        uuid id PK
        varchar nome
        char cpf UK "11 dígitos"
        varchar matricula UK "matrícula ou SIAPE"
        varchar email UK "institucional, minúsculo"
        text senha_hash "Argon2id"
        enum papel "ALUNO | ATLETICA | ADMIN"
        timestamp email_verificado_em "nulo até validar o OTP"
        timestamp consentimento_em "LGPD"
        varchar consentimento_versao
        timestamp criado_em
        timestamp atualizado_em
    }

    CODIGOS_VERIFICACAO {
        uuid id PK
        uuid usuario_id FK
        enum finalidade "VERIFICACAO_EMAIL | RECUPERACAO_SENHA"
        char codigo_hash "SHA-256 do OTP"
        timestamp expira_em "criado + 10 min"
        int tentativas "máx. 5"
        timestamp usado_em
        timestamp criado_em
    }

    SESSOES {
        uuid id PK
        uuid usuario_id FK
        char token_hash UK "SHA-256 do refresh token"
        timestamp expira_em "criado + 7 dias"
        timestamp revogada_em
        uuid substituida_por_id "rotação"
        varchar user_agent
        varchar ip
        timestamp criado_em
    }

    MODALIDADES {
        uuid id PK
        varchar slug UK
        varchar nome
        enum categoria
        text descricao
        varchar local
        varchar instrutor
        boolean ativa
        timestamp criado_em
    }

    TURMAS {
        uuid id PK
        varchar codigo UK "ex.: nat-a"
        uuid modalidade_id FK
        varchar nome
        char semestre "AAAA.S"
        varchar local
        enum_array dias "SEG, TER…"
        char hora_inicio "HH:MM"
        char hora_fim "HH:MM"
        int capacidade "maior que 0"
        boolean ativa
        timestamp criado_em
        timestamp atualizado_em
    }

    INSCRICOES {
        uuid id PK
        int numero UK "sequencial, compõe o protocolo"
        uuid usuario_id FK
        uuid turma_id FK
        enum status "PENDENTE | ATIVA | FILA | CONCLUIDA | CANCELADA"
        timestamp aceite_regulamento_em
        timestamp prazo_confirmacao "promoção da fila"
        timestamp homologada_em
        uuid homologada_por_id FK
        timestamp cancelada_em
        varchar motivo_cancelamento
        timestamp criado_em
        timestamp atualizado_em
    }

    LOGS_AUDITORIA {
        uuid id PK
        uuid usuario_id FK "nulo em ações anônimas"
        varchar acao "ex.: INSCRICAO_HOMOLOGADA"
        varchar entidade
        varchar entidade_id
        jsonb detalhes "antes/depois, sem dados sensíveis"
        varchar ip
        timestamp criado_em
    }
```

---

## 2. Entidades e relacionamentos

| Entidade | Papel no sistema | Relacionamentos |
|---|---|---|
| **usuarios** | Qualquer pessoa com conta: aluno-atleta, representante de atlética ou coordenação. O `papel` define o que ela pode fazer (RBAC). | 1:N com códigos, sessões, inscrições (como aluno), inscrições (como quem homologou) e logs. |
| **codigos_verificacao** | Códigos OTP de 6 dígitos para confirmar o e-mail (RF-01.2) e recuperar a senha (RF-01.3). | N:1 com usuário. Ao emitir um novo código, os anteriores da mesma finalidade são invalidados. |
| **sessoes** | Cada login gera uma sessão identificada por um refresh token. Permite logout real (revogação no servidor) e detecção de token roubado. | N:1 com usuário. `substituida_por_id` encadeia as rotações. |
| **modalidades** | Esporte ofertado (Natação, Futsal…). | 1:N com turmas. |
| **turmas** | Oferta concreta de uma modalidade num semestre: dias, horário, local e capacidade. É a unidade das regras RN-01 e RN-02. | N:1 com modalidade; 1:N com inscrições. |
| **inscricoes** | Pedido de vaga do aluno numa turma e todo o seu ciclo de vida. Funciona como entidade associativa entre `usuarios` e `turmas`, com atributos próprios (status, datas e protocolo). | N:1 com usuário (aluno), turma e usuário (homologador). |
| **logs_auditoria** | Trilha de auditoria das ações relevantes (RN-03, RF-08.3, RF-12). | N:1 opcional com usuário. |

**Cardinalidade principal:** um aluno tem 0..N inscrições, e uma turma tem 0..N inscrições. A relação aluno ↔ turma é N:N, resolvida por `inscricoes`.

---

## 3. Regras garantidas no banco

Além das validações da API, a migration [`20261129160520_init`](../api/prisma/migrations/20261129160520_init/migration.sql) cria restrições no próprio PostgreSQL, como **defesa em profundidade**:

| Restrição | Garante |
|---|---|
| `UNIQUE (cpf)`, `UNIQUE (email)`, `UNIQUE (matricula)` | RN-04: unicidade documental. |
| Índice único **parcial** `inscricoes (usuario_id, turma_id) WHERE status IN ('PENDENTE','ATIVA','FILA')` | O aluno não tem duas inscrições "vivas" na mesma turma, nem sob concorrência. Ele pode se inscrever de novo depois de cancelar. |
| `CHECK (capacidade > 0)` | Turma sempre com pelo menos 1 vaga. |
| `CHECK` do horário (`HH:MM` válido e `hora_inicio < hora_fim`) | RN-02 só compara faixas válidas. |
| `CHECK (cardinality(dias) > 0)` | Toda turma acontece em pelo menos um dia. |
| `CHECK (cpf ~ '^[0-9]{11}$')` e `CHECK (email = lower(email))` | CPF só com dígitos; e-mail normalizado. |
| `ON DELETE CASCADE` em códigos e sessões | Excluir um usuário remove junto os segredos dele. |

**O que não é armazenado:** senha em texto puro (só o hash Argon2id), código OTP em texto (só o SHA-256) e refresh token em texto (só o SHA-256). Os logs de auditoria nunca recebem senha, token, OTP ou CPF.

**Ocupação calculada, não armazenada:** vagas ocupadas = `COUNT(inscricoes WHERE status IN ('PENDENTE','ATIVA'))`, e a posição na fila sai da ordem do `numero` sequencial. Não há contador para dessincronizar.

---

## 4. Evolução planejada (próximas sprints)

Entidades já desenhadas nas telas do protótipo e ainda sem tabela:

```mermaid
erDiagram
    ATLETICAS ||--o{ USUARIOS : "representada por"
    ATLETICAS ||--o{ EQUIPES : "mantém"
    MODALIDADES ||--o{ EQUIPES : "da modalidade"
    EQUIPES }o--o{ USUARIOS : "atletas (máx. 14, RN-08)"
    TORNEIOS ||--o{ PARTIDAS : "chaveamento"
    EQUIPES ||--o{ PARTIDAS : "mandante/visitante"
    TURMAS ||--o{ ENCONTROS : "aulas"
    ENCONTROS ||--o{ PRESENCAS : "registro"
    USUARIOS ||--o{ PRESENCAS : "aluno"
    ESPACOS ||--o{ RESERVAS : "agenda"
    ATLETICAS ||--o{ PRODUTOS : "loja"
```

| Entidade | Requisitos | Observação |
|---|---|---|
| `atleticas` | RN-05 | Criada só por ADMIN; usuários ATLETICA passam a ter `atletica_id`. |
| `equipes`, `equipe_atletas` | RF-05, RN-08 | Um atleta por equipe e modalidade em cada torneio. |
| `torneios`, `partidas` | RF-04, RN-03 | Resultado homologado só muda com justificativa e log antes/depois (já suportado por `logs_auditoria.detalhes`). |
| `encontros`, `presencas` | RF-11, RN-07 | Frequência < 75% gera alerta e desligamento, liberando a vaga para a fila pela mesma rotina `promoverDaFila`. |
| `espacos`, `reservas` | RF-13 | O campo texto `turmas.local` vira FK para `espacos`. |
| `produtos`, `encomendas` | RF-14 | Loja da atlética. |
