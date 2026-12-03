# Marca, nome e logo

**Nome provisório:** IF Esportes
**Assinatura:** IF Esportes · IFAL Campus Maceió
**Versão:** 2.0 · 02/12/2026

> O nome é **provisório** e está centralizado em `src/config/brand.ts`. Para trocar, altere `brand.name` e os textos derivados; as telas, a logo e o rodapé são atualizados automaticamente.

---

## 1. Critérios de naming

Um bom nome para este projeto deve:

1. ser curto e fácil de falar em português;
2. remeter a esporte, campus ou comunidade sem ser genérico;
3. funcionar como nome de produto, de app e de perfil social;
4. não colidir com marcas existentes nem com o nome oficial de setores do IFAL;
5. permitir uma logo simples, legível a 32 px;
6. ser aprovado pela coordenação e pela instituição.

---

## 2. Shortlist

| Nome | Prós | Contras | Avaliação |
|---|---|---|---|
| **IF Esportes** (provisório) | Claro, institucional, fácil de entender e buscar; alinhado ao IFAL | Genérico; pode se confundir com o setor oficial de esportes | **Escolhido para o protótipo**; validar com a coordenação |
| **Pulso** | Curto, memorável, remete a energia e atualização em tempo real; ótimo para logo | Pode soar como app de saúde | Forte candidato para a versão final |
| **Tribuna** | Remete a arquibancada, notícia e comunidade; combina com editais e torneios | Também é nome de veículos de imprensa | Bom se o foco for comunicação |
| **Passe** | Duplo sentido: passe esportivo + passaporte; curto | Pode ser confundido com ingresso | Bom para o conceito de passaporte |
| **InterAtlética** | Explica a integração entre atléticas | Longo e descritivo | Funciona como subtítulo |
| **Fôlego** | Energia, resistência, saúde | Menos institucional | Alternativa criativa |
| **Maré** | Identidade de Maceió, movimento e ritmo | Pouco explícito sobre esporte | Alternativa poética |

**Recomendação:** manter **IF Esportes** durante a disciplina, por clareza e alinhamento institucional, e decidir o nome definitivo após a validação com a coordenação. Se a equipe quiser um nome de produto, **Pulso** é a alternativa mais forte.

**Cuidado:** “IFAL” e a marca do Instituto são institucionais. O uso acadêmico é permitido no contexto da disciplina, mas a publicação oficial exige autorização. Evite sugerir vínculo oficial que não existe.

---

## 3. Posicionamento e voz

**Posicionamento:** “O ponto único do esporte no campus — do primeiro treino ao pódio.”

**Tagline:** *O esporte do campus em um só lugar.*

**Promessa:** transparência de horários e vagas, inscrição sem burocracia e um histórico esportivo que valoriza o aluno.

**Tom de voz:**

- claro, direto e acolhedor;
- institucional sem ser formal demais;
- usa “você” e verbos de ação;
- evita jargão técnico e siglas não explicadas;
- em mensagens de erro, explica o que aconteceu e como resolver.

**Exemplos:**

- ✅ “Sua solicitação foi enviada. A coordenação confirma em até 2 dias úteis.”
- ✅ “Esta turma está lotada. Você pode entrar na fila de espera.”
- ❌ “Erro 422: capacidade excedida.”
- ❌ “Prezado discente, sua requisição foi protocolada.”

---

## 4. Conceito da logo

### 4.1 Símbolo

Uma composição de **quadras esportivas em perspectiva** que forma as letras **IF**:

- à esquerda, uma quadra de tênis em **lima**;
- ao centro, um campo de futebol em **verde**;
- na base, a curva de uma **pista** em verde-profundo;
- à direita, uma **grade de quadrados verdes** com um **ponto vermelho** de destaque.

O conjunto comunica a variedade de modalidades e a ideia de catálogo/grade organizada, sem depender de um monograma genérico. O ponto vermelho é o único acento quente e deve ser usado com moderação.

### 4.2 Assinatura

- **Horizontal (clara):** símbolo + “ESPORTES” em verde-escuro (`logo-if-esportes.svg`).
- **Horizontal (fundo escuro):** símbolo + “ESPORTES” em outline branco (`logo-if-esportes-dark.svg`).
- **Interface:** usa a assinatura horizontal clara ou escura conforme o tema — sem recortes e sem wordmark separado.
- **Ícone de app:** `app-icon.svg` (quadrado, com margem de segurança).
- **Favicon:** `favicon.svg` (símbolo reduzido, legível em 16–32 px).
- **Fundo transparente:** os arquivos têm alpha; podem ser aplicados sobre foto com overlay de contraste.

### 4.3 Cores

| Elemento | Cor |
|---|---|
| Quadra lima | `#B0E000` |
| Quadra verde | `#009030` |
| Verde profundo (pista) | `#004020` |
| Ponto de destaque | `#D80008` |
| Texto/neutro | `#0B1210` (ink-950) |
| Fundo claro | `#F8F8F8` / transparente |

> Os tokens de interface continuam em `design/tokens.json` (brand, lime, ink, paper). A logo usa uma paleta mais saturada; ela funciona como acento e não substitui os tokens de UI.

### 4.4 Construção e uso

- Área de respiro: no mínimo a altura do ponto vermelho em todos os lados.
- Tamanho mínimo digital: 32 px de altura; 96 px de largura para a assinatura horizontal.
- Não distorcer, girar, aplicar sombra, gradiente ou contorno.
- Não trocar as cores fora das variações previstas.
- Sobre foto, usar overlay escuro ou faixa de contraste.
- O símbolo já tem fundo transparente; não adicionar caixa branca atrás sem necessidade.

### 4.5 Arquivos

- `src/components/Brand.tsx` — componente React da marca (alterna entre a assinatura clara e a escura).
- `public/logo-if-esportes.svg` — assinatura horizontal clara (wordmark verde).
- `public/logo-if-esportes-dark.svg` — assinatura horizontal para fundo escuro (wordmark branco).
- `public/logo-if-esportes.png` / `logo-if-esportes-dark.png` — versões PNG transparentes.
- `public/app-icon.svg` — ícone quadrado.
- `public/favicon.svg` — favicon.
- `public/logo-mark.png` — símbolo recortado, sem o wordmark.
- `docs/presentation/assets/` — cópias usadas no deck.

---

## 5. Prompts para gerar a logo com IA

Use **Ideogram** ou **Recraft** quando precisar do texto correto; **Midjourney** para exploração de símbolo; **Figma** para finalizar o lettering. Gere 4–6 variações, escolha uma e vetorize.

### 5.1 Prompt principal (PT-BR)

> Logo esportiva para “IF Esportes”, plataforma de esportes do IFAL Campus Maceió. Composição em perspectiva de três quadras esportivas que forma as letras “IF”: quadra de tênis em verde-limão (#B0E000) à esquerda, campo de futebol em verde (#009030) ao centro e curva de pista em verde-profundo (#004020) na base; à direita, grade de quadrados verdes com um ponto vermelho (#D80008). Ao lado, wordmark “ESPORTES” em outline branco. Estilo flat, sem gradientes realistas, sem sombras, alto contraste, fundo transparente, aplicação em grade com variações.

### 5.2 Prompt principal (EN)

> Sports logo for “IF Esportes”, a university sports platform. A perspective composition of three sports courts forming the letters “IF”: a lime-green tennis court (#B0E000) on the left, a green football pitch (#009030) in the center, and a deep-green track curve (#004020) at the base; on the right, a grid of green rounded squares with one red dot (#D80008). Next to it, an outlined white “ESPORTES” wordmark. Flat design, no realistic gradients, no shadows, high contrast, transparent background, logo grid presentation with variations.

### 5.3 Negative prompt

> 3D, realistic, glossy, gradient, drop shadow, bevel, complex detail, thin hairlines, illegible text, mockup, photo, watermark, extra letters, distorted perspective, clip art, generic soccer ball, Olympic rings, generic shield.

### 5.4 Variações a pedir

1. Símbolo isolado em fundo transparente (quadras + grade + ponto).
2. Assinatura horizontal com o wordmark “ESPORTES” em outline.
3. Versão monocromática branca para fundo verde.
4. Ícone de app quadrado, com margem de segurança.
5. Aplicação em camiseta e em post social (para testar leitura).
6. Versão com “IFAL Campus Maceió” como assinatura secundária.

### 5.5 Ferramentas

| Ferramenta | Uso |
|---|---|
| Midjourney | Exploração de símbolo e estilo |
| Ideogram | Texto e lettering com melhor legibilidade |
| Recraft | Vetores e ícones editáveis |
| Figma AI / Figma | Finalização, grid, variações e arquivo final |
| Vectorizer.ai / Illustrator | Vetorização e limpeza de traços |
| Looka | Referência de combinações de marca (não usar como entrega final) |

---

## 6. Como trocar o nome

1. Edite `src/config/brand.ts`:

```ts
export const brand = {
  name: 'IF Esportes',
  institution: 'IFAL · Campus Maceió',
  tagline: 'O esporte do campus em um só lugar.',
  // ...
}
```

2. Atualize a logo em `public/` e o componente `src/components/Brand.tsx` se o monograma mudar.
3. Ajuste `index.html` (título e descrição) e o `README.md`.
4. Rode `npm run typecheck` e `npm run build`.

---

## 7. Checklist de marca

- [ ] Nome aprovado pela coordenação e pelo orientador.
- [ ] Logo legível em 24 px, 48 px e 512 px.
- [ ] Versões horizontal, vertical, monocromática e ícone.
- [ ] Contraste do ponto lima sobre o verde conferido.
- [ ] Arquivos SVG e PNG exportados com fundo transparente.
- [ ] Uso da marca do IFAL autorizado no contexto acadêmico.
- [ ] Nome e logo consistentes no TAP, na galeria de telas, no GitHub e no protótipo.
