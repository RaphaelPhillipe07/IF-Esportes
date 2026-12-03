# Apresentação do TAP — IF Esportes

Apresentação em HTML (slides) do TAP e da demonstração do sistema **IF Esportes**,
Plataforma de Esportes e Gestão Atlética do IFAL Campus Maceió.

> **Branch:** esta apresentação vive na branch `feat/backend-api` por enquanto.

## Como abrir

1. Abra `index.html` diretamente no navegador (duplo clique) — funciona via `file://`.
2. Para gravar o vídeo, entre em tela cheia (tecla `F` ou o botão ⛶) a **1920×1080**.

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

## Estrutura dos slides (10)

1. **Capa** — marca, proposta e os três pilares (modalidades, inscrições, passaporte).
2. **Problema e público** — dor, objetivo e os quatro perfis do TAP + print da Home.
3. **Stack e arquitetura** — React/TS/Vite, Tailwind, Express, PostgreSQL/Prisma,
   Argon2id/JWT e testes/CI.
4. **Etapas e riscos** — roadmap por sprints e riscos do TAP com mitigação.
5. **Modelo de dados** — 23 tabelas em 3 grupos, relacionamentos e constraints.
6. **Demonstração** — as 27 telas clicáveis, agrupadas por área.
7. **Autenticação, autorização e segurança** — fluxo OTP/JWT/RBAC, onde ficam os tokens
   e as camadas de proteção.
8. **Cadastro e inscrição** — campos/validações, caminho até o banco e trecho real da
   transação de inscrição.
9. **Equipe** — integrantes e funções.
10. **Encerramento** — links do sistema, galeria e repositório.

## Design e animações

- Tema derivado de `design/tokens.json`: verde `brand`, lima, `ink` e `paper`.
- Tipografia **Archivo** (display) + **Inter** (texto).
- Logo aplicado a partir do símbolo recortado (`docs/presentation/assets/logo-mark.png`) e da assinatura oficial (`public/logo-if-esportes-dark.svg`), com o wordmark em Archivo.
- Transição entre slides com **Web Animations API** (fade + deslocamento horizontal) e
  entrada em cascata dos elementos (`.arrive` com atraso por `--i`).
- `prefers-reduced-motion` desliga as animações.
- Layout responsivo (o palco ocupa a viewport; em telas pequenas o conteúdo rola).

## O que editar antes de gravar

- **Slide 9 (Equipe):** substituir nomes, funções e e-mails pelos dados reais.
- **Slide 6 (Demonstração):** os links apontam para o site publicado; se a demo for local,
  troque a constante `base` no script para `http://localhost:5173`.
- **Slide 4 (Riscos):** se o TAP oficial tiver redação própria, alinhe com
  [`docs/08-riscos.md`](../08-riscos.md).
- **Imagens:** a capa usa `assets/hero-track.jpg`, o encerramento `assets/estadio.jpg` e o
  print da Home `assets/home.png`. Substitua por fotos autorizadas do campus se necessário.

## Referência visual

A pasta `ref/` contém um deck de referência usado apenas como inspiração de estrutura e
animação. Ela é ignorada pelo git e não faz parte da entrega.
