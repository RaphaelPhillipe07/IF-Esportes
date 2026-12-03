# Apresentação do TAP — IF Esportes

Apresentação em HTML (slides) do TAP e da demonstração do sistema **IF Esportes**,
Plataforma de Esportes e Gestão Atlética do IFAL Campus Maceió.

> **Branch:** esta apresentação vive na `feat/presentation` e na `feat/entrega-03`.
>
> **Runbook do apresentador:** [`docs/09-roteiro-apresentador.md`](../09-roteiro-apresentador.md) — ambiente, tempos, falas e passo a passo da demo.

## Como abrir

1. Abra `index.html` diretamente no navegador (duplo clique) — funciona via `file://`.
2. Na raiz do repositório, rode `npm run slides` e abra **http://localhost:8100/index.html**.
3. Para gravar o vídeo, entre em tela cheia (tecla `F` ou o botão ⛶) a **1920×1080**.

> A porta **8025 é o Mailpit** (e-mail/OTP), não o deck. Use a 8100 para os slides.
> A apresentação usa **Google Fonts** (Archivo + Inter) e imagens de `public/images/`.
> Para gravar sem internet, baixe as fontes ou troque o `<link>` por uma fonte local.

## Navegação

| Entrada | Ação |
|---|---|
| `←` / `↑` / `PageUp` | slide anterior |
| `→` / `↓` / `PageDown` / `Espaço` | próximo slide |
| `Home` / `End` | primeiro / último slide |
| `F` | alterna tela cheia |
| Botões na tela | anterior / próximo |
| Seletor central | ir direto a um slide |
| Swipe horizontal | anterior / próximo (toque) |

O progresso fica na barra inferior e o slide atual aparece na URL (`#slide-3`), o que
permite retomar de onde parou.

## Estrutura dos slides (12)

1. **Capa** — marca, proposta e os três pilares (modalidades, inscrições, passaporte).
2. **Problema e público** — dor, objetivo e os quatro perfis do TAP + print da Home.
3. **Stack e arquitetura** — React/TS/Vite, Tailwind, Express, PostgreSQL/Prisma,
   Argon2id/JWT, testes/CI e infraestrutura local.
4. **Etapas e riscos** — roadmap por sprints e os 8 riscos do TAP com mitigação.
5. **Modelo de dados** — 23 tabelas, 7 grupos, relacionamentos e constraints.
6. **Demonstração** — as 27 telas clicáveis, agrupadas por área.
7. **Autenticação, autorização e segurança** — fluxo OTP/JWT/RBAC, onde ficam os tokens
   e as camadas de proteção.
8. **Cadastro de usuário** — campos/validações, caminho até o banco e código de
   `auth.schemas.ts` / `auth.service.ts`, com print da tela de login.
9. **Inscrição em cenário real** — conflito, vaga, fila e homologação, com print da
   tela de inscrições e trecho de `inscricoes.service.ts`.
10. **Roteiro da gravação** — tempos, quem fala, o que mostrar no sistema/código e
    checklist da atividade.
11. **Equipe** — integrantes e funções.
12. **Encerramento** — links do sistema, galeria, repositório e entrega no Classroom.

## Cobertura do roteiro do professor

| Exigência | Onde está |
|---|---|
| Problema, objetivo e público-alvo | Slide 2 |
| Linguagens, frameworks, banco e ferramentas + justificativas | Slide 3 |
| Etapas, entregas, prazos e andamento | Slide 4 |
| Riscos e mitigação (8 riscos do TAP) | Slide 4 |
| Modelo do banco: entidades, atributos e relacionamentos | Slide 5 |
| Tela de autenticação | Slide 7 + print no slide 8 + demo ao vivo |
| Método de autenticação (JWT + refresh) | Slide 7 |
| Autorização e controle de acesso (RBAC, 401/403) | Slide 7 |
| Onde ficam credenciais/tokens | Slide 7 |
| Segurança (Argon2id, rate limit, rotação etc.) | Slide 7 |
| Funcionalidade de cadastro | Slide 8 + demo ao vivo |
| Campos, validações, envio e armazenamento no banco | Slide 8 |
| Trechos de código do cadastro | Slide 8 (`auth.schemas.ts`, `auth.service.ts`) |
| Funcionalidade principal + cenário real | Slide 9 |
| Funcionalidade na interface | Slide 9 (print) + demo ao vivo |
| Trechos de código das regras de negócio | Slide 9 (`inscricoes.service.ts`) |
| Duração, gravação de tela, todos os integrantes, Classroom | Slide 10 e 12 |

## Design e animações

- Tema derivado de `design/tokens.json`: verde `brand`, lima, `ink` e `paper`.
- Tipografia **Archivo** (display) + **Inter** (texto).
- Logo aplicado como assinatura horizontal: `assets/logo-if-esportes.svg` no tema claro e `assets/logo-if-esportes-dark.svg` no escuro.
- Transição entre slides com **Web Animations API** (fade + deslocamento horizontal) e
  entrada em cascata dos elementos (`.arrive` com atraso por `--i`).
- Slide 7: as cinco etapas de autenticação são **botões clicáveis**; cada clique troca o
  trecho de código e o arquivo exibidos no card.
- Slide 9: o mesmo padrão para conflito, vaga, fila e homologação, com o print e o
  código alinhados na mesma linha e os cards na mesma base.
- `prefers-reduced-motion` desliga as animações.
- Layout responsivo (o palco ocupa a viewport; em telas pequenas o conteúdo rola).

## O que editar antes de gravar

- **Slide 11 (Equipe):** substituir nomes, funções e e-mails pelos dados reais.
- **Slide 6 (Demonstração):** os links apontam para o site publicado; se a demo for local,
  troque a constante `base` no script para `http://localhost:5173`.
- **Slide 4 (Riscos):** se o TAP oficial tiver redação própria, alinhe com
  [`docs/08-riscos.md`](../08-riscos.md).
- **Slide 10 (Roteiro):** ajustar tempos e responsáveis conforme a gravação real.
- **Imagens:** a capa usa `assets/hero-track.jpg`, o encerramento `assets/estadio.jpg`, o
  print da Home `assets/home.png`, o login `assets/login.png` e as inscrições
  `assets/inscricoes.png`. Substitua por capturas atualizadas/fotos autorizadas se necessário.

## Referência visual

A pasta `ref/` contém um deck de referência usado apenas como inspiração de estrutura e
animação. Ela é ignorada pelo git e não faz parte da entrega.
