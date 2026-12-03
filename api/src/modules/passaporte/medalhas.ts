import { prisma } from '../../lib/prisma.js'
import { classificar } from '../torneios/chave.js'
import { statusDoTorneio } from '../torneios/torneios.service.js'

export type Medalha = 'ouro' | 'prata' | 'bronze'

/**
 * Colocação final de cada equipe/atleta em um torneio (RF-05.2 / RF-05.3):
 * - eliminatória: final homologada → campeão (ouro) e vice (prata);
 *   perdedores das semifinais homologadas → bronze;
 * - pontos corridos: só depois de encerrado, os 3 primeiros da tabela;
 * - individual: a colocação registrada pela organização.
 * Retorna equipeId/usuarioId → { colocacao, medalha }.
 */
export async function colocacoesDoTorneio(torneioId: string) {
  const torneio = await prisma.torneio.findUniqueOrThrow({
    where: { id: torneioId },
    include: {
      partidas: true,
      equipes: { where: { status: 'APROVADA' }, include: { equipe: { select: { id: true, nome: true } } } },
      participantes: true,
    },
  })
  const resultado = new Map<string, { colocacao: number; medalha: Medalha | null; rotulo: string }>()
  const medalhaDa = (posicao: number): Medalha | null => (posicao === 1 ? 'ouro' : posicao === 2 ? 'prata' : posicao === 3 ? 'bronze' : null)

  if (torneio.formato === 'INDIVIDUAL') {
    for (const item of torneio.participantes) {
      if (item.colocacao) resultado.set(item.usuarioId, { colocacao: item.colocacao, medalha: medalhaDa(item.colocacao), rotulo: `${item.colocacao}º lugar` })
    }
    return resultado
  }

  if (torneio.formato === 'PONTOS_CORRIDOS') {
    if (statusDoTorneio(torneio) !== 'encerrado') return resultado
    const tabela = classificar(
      torneio.equipes.map((item) => item.equipe),
      torneio.partidas.filter((partida) => partida.status === 'HOMOLOGADA'),
    )
    for (const linha of tabela) {
      resultado.set(linha.equipeId, { colocacao: linha.pos, medalha: medalhaDa(linha.pos), rotulo: linha.pos === 1 ? 'Campeão' : `${linha.pos}º lugar` })
    }
    return resultado
  }

  // Eliminatória
  const ultimaRodada = Math.max(0, ...torneio.partidas.map((partida) => partida.rodada))
  const final = torneio.partidas.find((partida) => partida.rodada === ultimaRodada)
  const perdedor = (partida: (typeof torneio.partidas)[number]) =>
    (partida.placarA ?? 0) > (partida.placarB ?? 0) ? partida.equipeBId : partida.equipeAId
  const vencedor = (partida: (typeof torneio.partidas)[number]) =>
    (partida.placarA ?? 0) > (partida.placarB ?? 0) ? partida.equipeAId : partida.equipeBId

  if (final?.status === 'HOMOLOGADA') {
    resultado.set(vencedor(final)!, { colocacao: 1, medalha: 'ouro', rotulo: 'Campeão' })
    resultado.set(perdedor(final)!, { colocacao: 2, medalha: 'prata', rotulo: 'Vice-campeão' })
  }
  for (const semi of torneio.partidas.filter((partida) => partida.rodada === ultimaRodada - 1 && partida.status === 'HOMOLOGADA')) {
    const eliminado = perdedor(semi)
    if (eliminado && !resultado.has(eliminado)) resultado.set(eliminado, { colocacao: 3, medalha: 'bronze', rotulo: '3º lugar (semifinal)' })
  }
  return resultado
}
