# Modelo de dados (MER)

**Projeto:** IF Esportes · **SGBD:** PostgreSQL 17 · **ORM:** Prisma 7
**Versão:** 2.0 · 29/11/2026
**Fonte da verdade:** [`api/prisma/schema.prisma`](../api/prisma/schema.prisma) + migrations em [`api/prisma/migrations/`](../api/prisma/migrations/)

> Todas as entidades abaixo estão **implementadas** e são usadas pela API. São 23 tabelas, organizadas em 7 grupos. A seção 4 lista o que fica para depois.

---

## 1. Diagrama entidade-relacionamento

Para facilitar a leitura, o diagrama está em quatro partes. Os atributos completos estão na seção 2 e no `schema.prisma`.

### 1.1 Identidade, catálogo e inscrições

```mermaid
erDiagram
    USUARIOS ||--o{ CODIGOS_VERIFICACAO : "recebe"
    USUARIOS ||--o{ SESSOES : "abre"
    USUARIOS ||--o{ INSCRICOES : "solicita"
    USUARIOS |o--o{ LOGS_AUDITORIA : "executa"
    ATLETICAS |o--o{ USUARIOS : "representada por"
    MODALIDADES ||--|{ TURMAS : "oferece"
    TURMAS ||--o{ INSCRICOES : "recebe"

    USUARIOS {
        uuid id PK
        varchar nome
        char cpf UK
        varchar matricula UK
        varchar email UK
        varchar curso
        text senha_hash "Argon2id"
        enum papel "ALUNO | ATLETICA | ADMIN"
        uuid atletica_id FK "só ATLETICA"
        timestamp email_verificado_em
        timestamp consentimento_em
    }
    CODIGOS_VERIFICACAO {
        uuid id PK
        uuid usuario_id FK
        enum finalidade
        char codigo_hash "SHA-256"
        timestamp expira_em
        int tentativas
    }
    SESSOES {
        uuid id PK
        uuid usuario_id FK
        char token_hash UK "SHA-256"
        timestamp expira_em
        timestamp revogada_em
        uuid substituida_por_id
    }
    MODALIDADES {
        uuid id PK
        varchar slug UK
        varchar nome
        enum categoria
        boolean inscricoes_abertas
    }
    TURMAS {
        uuid id PK
        varchar codigo UK
        uuid modalidade_id FK
        char semestre
        varchar local
        enum_array dias
        char hora_inicio
        char hora_fim
        int capacidade
    }
    INSCRICOES {
        uuid id PK
        int numero UK "protocolo"
        uuid usuario_id FK
        uuid turma_id FK
        enum status "PENDENTE | ATIVA | FILA | CONCLUIDA | CANCELADA"
        timestamp prazo_confirmacao
        timestamp alerta_frequencia_em "RN-07"
        uuid homologada_por_id FK
    }
    LOGS_AUDITORIA {
        uuid id PK
        uuid usuario_id FK
        varchar acao
        varchar entidade
        jsonb detalhes "antes/depois"
        varchar ip
    }
```

### 1.2 Presença e frequência (RF-11, RN-07)

```mermaid
erDiagram
    TURMAS ||--o{ ENCONTROS : "tem aula em"
    ENCONTROS ||--o{ PRESENCAS : "registra"
    USUARIOS ||--o{ PRESENCAS : "aluno"
    USUARIOS |o--o{ PRESENCAS : "registrada por"

    ENCONTROS {
        uuid id PK
        uuid turma_id FK
        date data "UK com turma_id"
        char hora_inicio
        char hora_fim
    }
    PRESENCAS {
        uuid id PK
        uuid encontro_id FK
        uuid usuario_id FK "UK com encontro_id"
        enum status "PRESENTE | FALTA | JUSTIFICADA"
        enum origem "CHECKIN | CHAMADA"
        varchar justificativa
        varchar anexo_url
        uuid registrada_por_id FK
    }
```

### 1.3 Atléticas, equipes e torneios (RF-04, RN-03, RN-05, RN-08)

```mermaid
erDiagram
    ATLETICAS ||--o{ EQUIPES : "mantém"
    MODALIDADES ||--o{ EQUIPES : "da modalidade"
    EQUIPES ||--o{ EQUIPE_ATLETAS : "elenco"
    USUARIOS ||--o{ EQUIPE_ATLETAS : "atleta"
    ATLETICAS |o--o{ TORNEIOS : "organiza"
    MODALIDADES |o--o{ TORNEIOS : "da modalidade"
    TORNEIOS ||--o{ TORNEIO_EQUIPES : "inscrições"
    EQUIPES ||--o{ TORNEIO_EQUIPES : "inscrita"
    TORNEIOS ||--o{ PARTIDAS : "chave"
    EQUIPES |o--o{ PARTIDAS : "lado A / lado B"
    TORNEIOS ||--o{ PARTICIPACOES_INDIVIDUAIS : "provas"
    USUARIOS ||--o{ PARTICIPACOES_INDIVIDUAIS : "atleta"

    ATLETICAS {
        uuid id PK
        varchar nome UK
        varchar curso
        boolean ativa
    }
    EQUIPES {
        uuid id PK
        varchar nome UK
        uuid atletica_id FK
        uuid modalidade_id FK
        enum genero
        varchar tecnico
    }
    EQUIPE_ATLETAS {
        uuid id PK
        uuid equipe_id FK
        uuid usuario_id FK
        uuid modalidade_id "UK com usuario_id (RN-08)"
        varchar posicao
    }
    TORNEIOS {
        uuid id PK
        varchar slug UK
        uuid modalidade_id FK
        enum formato "ELIMINATORIA | PONTOS_CORRIDOS | INDIVIDUAL"
        date inicio
        date fim
        date inscricoes_ate
        uuid atletica_id FK "nulo = coordenação"
        boolean chave_publicada
        varchar regulamento_url
    }
    TORNEIO_EQUIPES {
        uuid id PK
        uuid torneio_id FK
        uuid equipe_id FK
        enum status "PENDENTE | APROVADA | RECUSADA"
    }
    PARTIDAS {
        uuid id PK
        uuid torneio_id FK
        int rodada
        int posicao
        varchar fase
        uuid equipe_a_id FK
        uuid equipe_b_id FK
        int placar_a
        int placar_b
        enum status "AGENDADA | EM_ANDAMENTO | HOMOLOGADA"
    }
    PARTICIPACOES_INDIVIDUAIS {
        uuid id PK
        uuid torneio_id FK
        uuid usuario_id FK
        varchar prova
        int colocacao
        varchar resultado
    }
```

### 1.4 Notícias, espaços e loja (RF-06, RF-13, RF-14)

```mermaid
erDiagram
    USUARIOS ||--o{ NOTICIAS : "autor"
    NOTICIAS ||--o{ NOTICIA_ANEXOS : "anexos"
    ESPACOS ||--o{ RESERVAS : "agenda"
    USUARIOS ||--o{ RESERVAS : "solicita"
    ATLETICAS ||--o{ PRODUTOS : "vende"
    PRODUTOS ||--o{ ENCOMENDAS : "item"
    ATLETICAS ||--o{ ENCOMENDAS : "pede"
    ATLETICAS ||--o{ MATERIAIS : "possui"

    NOTICIAS {
        uuid id PK
        varchar slug UK
        enum categoria "NOTICIA | EDITAL | COMUNICADO"
        enum status "RASCUNHO | PUBLICADA"
        boolean destaque "no máximo 1"
        uuid autor_id FK
        timestamp publicada_em
    }
    NOTICIA_ANEXOS {
        uuid id PK
        uuid noticia_id FK
        varchar titulo
        varchar url
    }
    ESPACOS {
        uuid id PK
        varchar nome UK "= turmas.local"
        varchar tipo
        int capacidade
    }
    RESERVAS {
        uuid id PK
        uuid espaco_id FK
        date data
        char hora_inicio
        char hora_fim
        enum status "CONFIRMADA | CANCELADA"
        uuid solicitante_id FK
    }
    PRODUTOS {
        uuid id PK
        uuid atletica_id FK
        varchar nome "UK com atletica_id"
        int preco_centavos
        int estoque
        int estoque_minimo
    }
    ENCOMENDAS {
        uuid id PK
        uuid produto_id FK
        int quantidade
        varchar personalizacao
        date prazo
        enum status "ABERTA | FECHADA | ENTREGUE"
    }
    MATERIAIS {
        uuid id PK
        uuid atletica_id FK
        varchar nome
        varchar responsavel
        enum status "DISPONIVEL | EMPRESTADO"
        varchar emprestado_para
    }
```

---

## 2. Entidades

| Grupo | Entidade | Papel no sistema |
|---|---|---|
| Identidade | **usuarios** | Qualquer conta. O `papel` define o RBAC, e `atletica_id` vincula o representante à atlética (RN-05). |
| | **codigos_verificacao** | OTP de 6 dígitos (só o hash) para confirmar e-mail e recuperar senha. |
| | **sessoes** | Uma por login. O refresh token é guardado como hash, com rotação e revogação. |
| Catálogo | **modalidades** / **turmas** | O esporte e a sua oferta semanal (dias, horário, local, capacidade). |
| Inscrições | **inscricoes** | Associativa aluno ↔ turma, com status, protocolo, fila, prazo de confirmação e alerta de frequência. |
| Presença | **encontros** | Aula concreta de uma turma numa data, criada pelo check-in ou pela chamada. |
| | **presencas** | Presente, falta ou justificada, por aluno e encontro. Alimenta a frequência, o RN-07, o passaporte e o ranking. |
| Torneios | **atleticas** | Criadas pela coordenação. Têm representantes, equipes, torneios, loja e materiais. |
| | **equipes** / **equipe_atletas** | Elenco. Um atleta joga em uma única equipe por modalidade (RN-08), garantido por índice único. |
| | **torneios** | Formato, datas, organização (atlética ou coordenação), regulamento e publicação da chave. |
| | **torneio_equipes** | Inscrição de equipe, com aprovação pela organização. |
| | **partidas** | Jogos da chave. A posição (rodada, posição) define para onde vai o vencedor na eliminatória. |
| | **participacoes_individuais** | Inscrição do atleta em provas individuais e a colocação final. |
| Conteúdo | **noticias** / **noticia_anexos** | Publicações com rascunho, destaque único e anexos validados. |
| Espaços | **espacos** / **reservas** | Espaços físicos e reservas pontuais sem sobreposição com aulas nem com outras reservas. |
| Loja | **produtos** / **encomendas** / **materiais** | Estoque com mínimo, encomendas coletivas e materiais emprestáveis. |
| Auditoria | **logs_auditoria** | Trilha de todas as ações relevantes, com autor, IP e antes/depois. |

**Valores calculados, não armazenados:**
- vagas ocupadas e posição na fila;
- frequência (`presentes / (presentes + faltas)`);
- classificação dos torneios, medalhas e conquistas;
- ranking mensal e status do torneio (pelas datas).

Assim não há contadores que possam ficar dessincronizados.

---

## 3. Regras garantidas no banco (defesa em profundidade)

| Restrição | Garante |
|---|---|
| `UNIQUE` em CPF, e-mail e matrícula | RN-04 |
| Índice único parcial `inscricoes (usuario_id, turma_id) WHERE status IN (PENDENTE, ATIVA, FILA)` | Uma inscrição viva por aluno e turma, mesmo sob concorrência |
| `UNIQUE (turma_id, data)` em encontros e `UNIQUE (encontro_id, usuario_id)` em presenças | Uma chamada por aula e um registro por aluno |
| `CHECK` de justificativa só em `JUSTIFICADA` | Coerência da presença |
| `UNIQUE (modalidade_id, usuario_id)` em equipe_atletas | RN-08: uma equipe por modalidade |
| `CHECK` de placar ≥ 0, equipes A ≠ B e datas do torneio | Integridade da chave |
| Índice único parcial `noticias (destaque) WHERE destaque` | RF-06.4: no máximo um destaque |
| `CHECK` publicada ⇒ `publicada_em` preenchido | Coerência da publicação |
| `CHECK` de horário `HH:MM` com início < fim (turmas e reservas) | RN-02 e RF-13.3 comparam faixas válidas |
| `CHECK` estoque, preço e quantidades ≥ 0; empréstimo exige destinatário | RF-14 |
| `ON DELETE CASCADE` em códigos, sessões, presenças, anexos e elencos | Remoção consistente |

Senha, OTP e refresh token **nunca** são guardados em texto, só como hash. Os logs não recebem dados sensíveis.

---

## 4. O que fica para depois

| Item | Requisito | Observação |
|---|---|---|
| Papel PROFESSOR | RF-11.2 | Hoje a chamada é da coordenação (ADMIN). Um papel próprio exige revisar o RBAC com a equipe. |
| Amistosos com atléticas externas | RF-04.8 (Could) | Pede uma entidade de "atlética convidada" fora do campus. |
| Link público do passaporte | RF-05.6 (Could) | Exige decisão de privacidade (o que pode ser público). |
| Grade acadêmica oficial | RF-13.3 | A reserva confere conflito com as aulas das turmas esportivas; a grade de aulas do IFAL não é integrada. |
| Upload de arquivos | RF-06.5 / RF-11.3 | Anexos e atestados são links; armazenar arquivos pede um storage (S3 ou similar). |
