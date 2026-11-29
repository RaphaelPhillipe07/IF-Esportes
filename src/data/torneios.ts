import { useCallback, useEffect, useState } from 'react'
import { apiHabilitada, torneiosApi, type PartidaApi, type TorneioApi, type TorneioDetalheApi } from '@/lib/api'
import { chaveFutsal, classificacaoFutsal, modalidades, proximosJogos, torneios as torneiosMock } from './mock'
import type { BracketRound, SportKey, Torneio } from './types'

/**
 * Torneios para as telas. No protótipo vêm do mock; no modo integrado da API,
 * convertidos para os mesmos formatos (Torneio, BracketRound, linhas de
 * classificação) — imagem e ícone continuam vindo do mock/modalidade.
 */

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const ROTULO_FORMATO = { ELIMINATORIA: 'Eliminatória simples', PONTOS_CORRIDOS: 'Pontos corridos', INDIVIDUAL: 'Provas individuais' }

function periodo(inicio: string, fim: string) {
  const [, mi, di] = inicio.split('-').map(Number)
  const [, mf, df] = fim.split('-').map(Number)
  if (inicio === fim) return `${String(di).padStart(2, '0')} de ${MESES_LONGOS[mi - 1]}`
  if (mi === mf) return `${String(di).padStart(2, '0')} a ${String(df).padStart(2, '0')} de ${MESES_LONGOS[mf - 1]}`
  return `${String(di).padStart(2, '0')} de ${MESES_LONGOS[mi - 1]} a ${String(df).padStart(2, '0')} de ${MESES_LONGOS[mf - 1]}`
}

function visual(slug: string, modalidadeSlug: string | undefined): { imagem: string; sport: SportKey } {
  const doMock = torneiosMock.find((item) => item.slug === slug)
  if (doMock) return { imagem: doMock.imagem, sport: doMock.sport }
  const modalidade = modalidades.find((item) => item.slug === modalidadeSlug)
  return { imagem: modalidade?.imagem ?? '/images/estadio.jpg', sport: modalidade?.sport ?? 'futsal' }
}

export function torneioDaApi(torneio: TorneioApi): Torneio {
  return {
    slug: torneio.slug,
    nome: torneio.nome,
    modalidade: torneio.modalidade?.nome ?? 'Multiesportivo',
    periodo: periodo(torneio.inicio, torneio.fim),
    inicio: torneio.inicio,
    fim: torneio.fim,
    local: torneio.local,
    status: torneio.status,
    equipes: torneio.equipes,
    jogos: torneio.jogos,
    atletas: torneio.atletas,
    inscricoesAte: torneio.inscricoesAte,
    organizador: torneio.organizador,
    formato: torneio.formatoDescricao ?? ROTULO_FORMATO[torneio.formato],
    descricao: torneio.descricao,
    ...visual(torneio.slug, torneio.modalidade?.slug),
  }
}

function horario(inicio: string | null) {
  if (!inicio) return undefined
  const data = new Date(inicio)
  return `${data.getDate()} ${MESES[data.getMonth()]} · ${String(data.getHours()).padStart(2, '0')}h${String(data.getMinutes()).padStart(2, '0')}`
}

const STATUS_JOGO = { HOMOLOGADA: 'homologado', EM_ANDAMENTO: 'em-andamento', AGENDADA: 'agendado' } as const

export function rodadas(partidas: PartidaApi[]): BracketRound[] {
  const porRodada = new Map<number, PartidaApi[]>()
  for (const partida of partidas) porRodada.set(partida.rodada, [...(porRodada.get(partida.rodada) ?? []), partida])
  return [...porRodada.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, jogos]) => ({
      nome: jogos[0].fase,
      partidas: jogos.map((partida) => ({
        id: partida.id,
        timeA: partida.equipeA?.nome ?? 'A definir',
        timeB: partida.equipeB?.nome ?? 'A definir',
        placarA: partida.placarA ?? undefined,
        placarB: partida.placarB ?? undefined,
        status: STATUS_JOGO[partida.status],
        horario: horario(partida.inicio),
      })),
    }))
}

function proximos(detalhe: TorneioDetalheApi) {
  return detalhe.partidas
    .filter((partida) => partida.status !== 'HOMOLOGADA' && partida.equipeA && partida.equipeB)
    .slice(0, 4)
    .map((partida) => {
      const data = partida.inicio ? new Date(partida.inicio) : null
      return {
        modalidade: detalhe.modalidade?.nome ?? 'Multiesportivo',
        fase: partida.fase,
        timeA: partida.equipeA!.nome,
        timeB: partida.equipeB!.nome,
        data: data ? `${data.getDate()} ${MESES[data.getMonth()]}` : 'A definir',
        hora: data ? `${String(data.getHours()).padStart(2, '0')}h${String(data.getMinutes()).padStart(2, '0')}` : '',
        local: partida.local ?? detalhe.local,
      }
    })
}

// ── Lista ────────────────────────────────────────────────────────────────

let cache: Torneio[] | null = apiHabilitada ? null : torneiosMock
const ouvintes = new Set<() => void>()

export function recarregarTorneios() {
  if (!apiHabilitada) return Promise.resolve()
  return torneiosApi
    .listar()
    .then(({ torneios }) => {
      cache = torneios.map(torneioDaApi)
    })
    .catch(() => {
      cache ??= torneiosMock
    })
    .finally(() => ouvintes.forEach((ouvinte) => ouvinte()))
}

export function useTorneios() {
  const [, forcar] = useState(0)
  useEffect(() => {
    const ouvinte = () => forcar((n) => n + 1)
    ouvintes.add(ouvinte)
    if (apiHabilitada && cache === null) void recarregarTorneios()
    return () => {
      ouvintes.delete(ouvinte)
    }
  }, [])
  return { torneios: cache ?? [], carregando: cache === null }
}

// ── Detalhe ──────────────────────────────────────────────────────────────

export type DetalheTela = {
  torneio: Torneio
  rodadas: BracketRound[]
  classificacao: typeof classificacaoFutsal
  proximosJogos: typeof proximosJogos
  detalhe: TorneioDetalheApi | null
}

function detalheDoMock(slug: string): DetalheTela | null {
  const torneio = torneiosMock.find((item) => item.slug === slug)
  if (!torneio) return null
  return { torneio, rodadas: chaveFutsal, classificacao: classificacaoFutsal, proximosJogos, detalhe: null }
}

/** Detalhe do torneio; `recarregar` busca de novo após uma ação de gestão. */
export function useTorneioDetalhe(slug: string | undefined) {
  const [estado, setEstado] = useState<{ dados: DetalheTela | null; carregando: boolean }>(() =>
    apiHabilitada ? { dados: null, carregando: true } : { dados: slug ? detalheDoMock(slug) : null, carregando: false },
  )

  const aplicar = useCallback((detalhe: TorneioDetalheApi) => {
    setEstado({
      carregando: false,
      dados: {
        torneio: torneioDaApi(detalhe),
        rodadas: rodadas(detalhe.partidas),
        classificacao: detalhe.classificacao,
        proximosJogos: proximos(detalhe),
        detalhe,
      },
    })
  }, [])

  const recarregar = useCallback(async () => {
    if (!apiHabilitada || !slug) return
    try {
      aplicar((await torneiosApi.detalhar(slug)).torneio)
    } catch {
      setEstado({ dados: null, carregando: false })
    }
  }, [slug, aplicar])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  return { ...estado, recarregar, aplicar }
}

/** Próximos jogos (não homologados) dos torneios em andamento — visão geral do aluno. */
export function useProximosJogos() {
  const { torneios } = useTorneios()
  const [jogos, setJogos] = useState<typeof proximosJogos>(apiHabilitada ? [] : proximosJogos)

  useEffect(() => {
    if (!apiHabilitada) return
    const emAndamento = torneios.filter((torneio) => torneio.status === 'andamento')
    Promise.all(emAndamento.map((torneio) => torneiosApi.detalhar(torneio.slug).then(({ torneio: detalhe }) => detalhe)))
      .then((detalhes) =>
        setJogos(
          detalhes
            .flatMap((detalhe) => proximos(detalhe))
            .slice(0, 3),
        ),
      )
      .catch(() => setJogos([]))
  }, [torneios])

  return jogos
}
