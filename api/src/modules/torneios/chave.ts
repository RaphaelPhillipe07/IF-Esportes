/**
 * Regras puras de chaveamento e classificação (sem banco), testadas em
 * tests/torneios-regras.test.ts.
 */

export type JogoPlanejado = {
  rodada: number
  posicao: number
  fase: string
  equipeAId: string | null
  equipeBId: string | null
}

const NOMES_FASE: Record<number, string> = { 1: 'Final', 2: 'Semifinais', 4: 'Quartas de final', 8: 'Oitavas de final' }

/** Nome da fase pelo número de jogos da rodada (1 = Final, 2 = Semifinais…). */
export function nomeDaFase(jogosNaRodada: number) {
  return NOMES_FASE[jogosNaRodada] ?? `Fase de ${jogosNaRodada * 2}`
}

/**
 * Eliminatória simples. Completa até a próxima potência de 2 com "byes":
 * quem cai contra um bye já aparece classificado na rodada seguinte.
 * As equipes entram na ordem recebida (o service embaralha ou usa a ordem de
 * inscrição).
 */
export function chaveEliminatoria(equipes: string[]): { jogos: JogoPlanejado[]; avancosPorBye: { rodada: number; posicao: number; lado: 'A' | 'B'; equipeId: string }[] } {
  if (equipes.length < 2) throw new Error('São necessárias pelo menos 2 equipes.')
  let tamanho = 2
  while (tamanho < equipes.length) tamanho *= 2
  const vagas: (string | null)[] = [...equipes, ...Array(tamanho - equipes.length).fill(null)]

  // Distribui os byes: equipe i enfrenta a vaga (tamanho - 1 - i).
  const pares: [string | null, string | null][] = []
  for (let i = 0; i < tamanho / 2; i++) pares.push([vagas[i], vagas[tamanho - 1 - i]])

  const jogos: JogoPlanejado[] = []
  const avancosPorBye: { rodada: number; posicao: number; lado: 'A' | 'B'; equipeId: string }[] = []
  let jogosNaRodada = tamanho / 2
  for (let rodada = 1; jogosNaRodada >= 1; rodada++, jogosNaRodada /= 2) {
    for (let posicao = 0; posicao < jogosNaRodada; posicao++) {
      const [a, b] = rodada === 1 ? pares[posicao] : [null, null]
      if (rodada === 1 && (a === null || b === null)) {
        // Jogo com bye não é criado: a equipe avança direto.
        const classificado = (a ?? b)!
        avancosPorBye.push({ rodada: 2, posicao: Math.floor(posicao / 2), lado: posicao % 2 === 0 ? 'A' : 'B', equipeId: classificado })
        continue
      }
      jogos.push({ rodada, posicao, fase: nomeDaFase(jogosNaRodada), equipeAId: a, equipeBId: b })
    }
  }
  return { jogos, avancosPorBye }
}

/** Pontos corridos: todos contra todos em turno único (método do círculo). */
export function chavePontosCorridos(equipes: string[]): JogoPlanejado[] {
  if (equipes.length < 2) throw new Error('São necessárias pelo menos 2 equipes.')
  const lista: (string | null)[] = equipes.length % 2 ? [...equipes, null] : [...equipes]
  const n = lista.length
  const jogos: JogoPlanejado[] = []
  for (let rodada = 1; rodada < n; rodada++) {
    let posicao = 0
    for (let i = 0; i < n / 2; i++) {
      const a = lista[i]
      const b = lista[n - 1 - i]
      if (a && b) jogos.push({ rodada, posicao: posicao++, fase: `Rodada ${rodada}`, equipeAId: a, equipeBId: b })
    }
    // Gira todos menos o primeiro.
    lista.splice(1, 0, lista.pop()!)
  }
  return jogos
}

/** Para onde vai o vencedor de (rodada, posição) na eliminatória. */
export function proximoJogo(rodada: number, posicao: number) {
  return { rodada: rodada + 1, posicao: Math.floor(posicao / 2), lado: (posicao % 2 === 0 ? 'A' : 'B') as 'A' | 'B' }
}

export type LinhaClassificacao = {
  equipeId: string
  j: number
  v: number
  e: number
  d: number
  gp: number
  gc: number
  sg: number
  pts: number
}

/**
 * RF-04.6 — classificação a partir dos jogos homologados: vitória 3,
 * empate 1, derrota 0. Desempate: pontos, saldo, gols pró, vitórias e nome.
 */
export function classificar(
  equipes: { id: string; nome: string }[],
  jogos: { equipeAId: string | null; equipeBId: string | null; placarA: number | null; placarB: number | null }[],
) {
  const tabela = new Map<string, LinhaClassificacao>(
    equipes.map((equipe) => [equipe.id, { equipeId: equipe.id, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, sg: 0, pts: 0 }]),
  )
  for (const jogo of jogos) {
    if (!jogo.equipeAId || !jogo.equipeBId || jogo.placarA === null || jogo.placarB === null) continue
    const a = tabela.get(jogo.equipeAId)
    const b = tabela.get(jogo.equipeBId)
    if (!a || !b) continue
    a.j++
    b.j++
    a.gp += jogo.placarA
    a.gc += jogo.placarB
    b.gp += jogo.placarB
    b.gc += jogo.placarA
    if (jogo.placarA > jogo.placarB) {
      a.v++
      b.d++
      a.pts += 3
    } else if (jogo.placarA < jogo.placarB) {
      b.v++
      a.d++
      b.pts += 3
    } else {
      a.e++
      b.e++
      a.pts++
      b.pts++
    }
  }
  const nome = new Map(equipes.map((equipe) => [equipe.id, equipe.nome]))
  return [...tabela.values()]
    .map((linha) => ({ ...linha, sg: linha.gp - linha.gc }))
    .sort(
      (x, y) =>
        y.pts - x.pts || y.sg - x.sg || y.gp - x.gp || y.v - x.v || nome.get(x.equipeId)!.localeCompare(nome.get(y.equipeId)!),
    )
    .map((linha, indice) => ({ pos: indice + 1, ...linha, equipe: nome.get(linha.equipeId)! }))
}
