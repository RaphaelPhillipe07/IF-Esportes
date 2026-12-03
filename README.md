# IF Esportes

**Plataforma de Esportes e Gestão Atlética do IFAL Campus Maceió** — protótipo acadêmico do Projeto Integrador em Sistemas de Informação.

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white)

![Home do IF Esportes](docs/prints/home.png)

*Home do protótipo em 1440 px no tema escuro: hero, destaque de torneio ao vivo e indicadores do campus.*

---

## Repositório

- **GitHub:** [RaphaelPhillipe07/IF-Esportes](https://github.com/RaphaelPhillipe07/IF-Esportes)
- **Site publicado:** [raphaelphillipe07.github.io/IF-Esportes](https://raphaelphillipe07.github.io/IF-Esportes/)
- **Branches:** `main` (estável), `feat/entrega-02` (front/design em modo mockado, publicada no GitHub Pages) e `feat/entrega-03` (versão completa com backend, a ser mergeada na `main`).

Processo completo — branches, commits, PR, CI/CD, issues e qualidade — em [`docs/04-repositorio-e-processo.md`](docs/04-repositorio-e-processo.md).

---

## O que é

Uma plataforma web responsiva para centralizar modalidades, turmas, inscrições, torneios, notícias e o passaporte esportivo dos alunos do IFAL Campus Maceió. O protótipo cobre os quatro perfis do TAP:

- **Visitante** — catálogo, torneios, notícias e editais.
- **Aluno-atleta** — inscrição em turmas, frequência e passaporte esportivo.
- **Atlética** — equipes, atletas, torneios, chaves e resultados.
- **Coordenação/Admin** — modalidades, turmas, homologações, relatórios e auditoria.

---

## Status

| Entrega | Situação |
|---|---|
| 21 telas de alta fidelidade | ✅ prontas |
| 8 wireframes de referência (SVG) | ✅ prontos · consultáveis na galeria |
| Galeria navegável + matriz de rastreabilidade | ✅ pronta · entrega oficial das telas |
| 58 RF aprovados mapeados em tela | ✅ 58/58 atendidos |
| Requisitos refinados | ✅ documentados |
| CI + deploy no GitHub Pages | ✅ ativos (`.github/workflows/`) |
| Tema claro/escuro (toggle + persistência) | ✅ |
| Nova identidade visual (assinatura horizontal) | ✅ |
| Backend/API | ⏳ próxima etapa |

Publicado em `https://raphaelphillipe07.github.io/IF-Esportes/` (deploy automático a cada push na `feat/entrega-02`, branch de front/design mockado). A `feat/entrega-03` concentra a versão completa e será mergeada na `main`. Em desenvolvimento, `npm run dev` serve `http://localhost:5173`; o build de produção roda em `http://localhost:4173/IF-Esportes/` após `npm run build && npm run preview`. A entrega das telas fica em `/galeria`.

---

## Stack

- **React 19 + TypeScript + Vite 6**
- **Tailwind CSS 3.4** com tokens próprios
- **React Router 7**
- **Lucide React** para ícones
- **Fontes variáveis** Archivo (display) e Inter (texto), via `@fontsource-variable`

---

## Como rodar

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`. Para o build de produção:

```bash
npm run build
npm run preview
```

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento em `http://localhost:5173` |
| `npm run build` | Typecheck + build de produção em `dist/` (com `404.html` para o Pages) |
| `npm run preview` | Serve o build em `http://localhost:4173/IF-Esportes/` |
| `npm run typecheck` | Verificação de tipos |
| `python scripts/generate-wireframes.py` | Regenera os 8 SVGs de referência dos wireframes |
---
## Telas

| # | Tela | Rota |
|---|---|---|
| 01 | Home | `/` |
| 02 | Catálogo de modalidades | `/modalidades` |
| 03 | Detalhe da modalidade | `/modalidades/natacao` |
| 04 | Solicitação de vaga | `/modalidades/natacao/inscricao` |
| 05 | Torneios | `/torneios` |
| 06 | Detalhe do torneio | `/torneios/jogos-internos-2026` |
| 07 | Notícias e editais | `/noticias` |
| 08 | Entrar / criar conta | `/entrar` |
| 09 | Verificação OTP | `/verificar` |
| 10 | Dashboard do aluno | `/app` |
| 11 | Minhas inscrições | `/app/inscricoes` |
| 12 | Passaporte esportivo | `/app/atleta` |
| 13 | Painel da atlética | `/gestao` |
| 14 | Equipes e atletas | `/gestao/equipes` |
| 15 | Gestão de torneio | `/gestao/torneios/jogos-internos-2026` |
| 16 | Painel administrativo | `/admin` |
| 17 | Modalidades e turmas | `/admin/modalidades` |
| 18 | Relatórios e auditoria | `/admin/relatorios` |
| 19 | Presença e faltas | `/app/presenca` |
| 20 | Espaços e reservas | `/admin/espacos` |
| 21 | Loja e estoque | `/gestao/loja` |

Galeria com todas as telas: `/galeria`. Essa galeria é a **entrega oficial das telas** — cada card abre a tela real e navegável no próprio app, com badges de evidência (requisitos · entrevistas · validação) e uma **matriz de rastreabilidade interativa**, tudo alimentado pela fonte única `src/data/rastreabilidade.ts`.

---

## Documentação

- [Requisitos refinados](docs/01-requisitos.md) — RF, RNF, RN, histórias, Gherkin, matriz e roteiro de entrevistas.
- [Inspiração e design](docs/02-inspiracao-design.md) — sites para referência e decisões visuais.
- [Marca e logo](docs/03-marca-e-logo.md) — nome, posicionamento, conceito e prompts de logo.
- [Repositório e processo](docs/04-repositorio-e-processo.md) — repositório, branches, CI/CD, deploy, issues e qualidade.
- [Validação com usuários](docs/validacao/README.md) — ficha de sessão e roteiro de testes.
- [Créditos das imagens](docs/creditos-imagens.md).

---

## Estrutura

```text
src/
  components/   # UI, marca, cards, gráficos, bracket
  config/       # brand.ts
  data/         # tipos, dados de demonstração e rastreabilidade.ts
  layouts/      # público, auth e app shell
  lib/          # utilidades
  screens/      # 21 telas
  App.tsx
  index.css
  main.tsx
design/
  tokens.json
  wireframes/   # 8 SVGs de referência
docs/
  prints/       # capturas usadas na documentação
  validacao/    # ficha de sessão e roteiro de testes
.github/        # CI, deploy do Pages e template de PR
public/
scripts/
```

---

## Acessibilidade e responsividade

- Layout de 360 px a 1920 px.
- Foco visível, labels, `aria-label` e navegação por teclado.
- Contraste AA e status que não dependem só de cor.
- `prefers-reduced-motion` respeitado.
- Tabelas com scroll horizontal controlado.

---

## Próximos passos

1. Revisar as 21 telas com a equipe e a coordenação pela galeria (`/galeria`).
2. Ajustar o que for apontado na validação (ver `docs/validacao/`).
3. Publicar o link da galeria no TAP.
4. Modelar o MER e iniciar o backend.
5. Substituir os dados mockados pela API.
6. Adicionar lint, testes unitários e E2E no CI.
7. Homologação e apresentação.

---

## Licença e uso

Projeto acadêmico do IFAL Campus Maceió. Código sob licença MIT (a definir com a equipe); documentação e design sob CC BY-NC-SA 4.0. A marca IFAL é institucional e seu uso oficial requer autorização. As fotos são de demonstração (Unsplash) e devem ser substituídas por imagens autorizadas do campus.
