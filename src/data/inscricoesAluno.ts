import { useCallback, useEffect, useState } from 'react'
import { ApiError, apiHabilitada, inscricoesApi, type DiaSemana, type InscricaoApi } from '@/lib/api'
import { inscricoes as inscricoesMock, modalidades } from './mock'
import type { Inscricao, SportKey } from './types'

/**
 * Inscrições do aluno logado, no formato que as telas exibem. No modo
 * integrado vêm de GET /api/inscricoes/minhas; no protótipo, do mock.
 * Usado por "Minhas inscrições" e pela visão geral do aluno.
 */
export type ItemInscricao = Inscricao & {
  slug: string
  protocolo?: string
  prazoConfirmacao?: string | null
  motivoCancelamento?: string | null
  /** Percentual de frequência calculado pela API (null = ainda sem chamadas). */
  frequenciaPercentual?: number | null
  /** RN-07: aluno já alertado por frequência abaixo de 75%. */
  alertaFrequencia?: boolean
  /** Dias e horário da turma (só no modo integrado) — usados para o próximo treino. */
  agenda?: { dias: DiaSemana[]; horaInicio: string; horaFim: string }
}

const sportPorSlug = (slug: string): SportKey => modalidades.find((item) => item.slug === slug)?.sport ?? 'futsal'

function daApi(inscricao: InscricaoApi): ItemInscricao {
  return {
    id: inscricao.id,
    slug: inscricao.modalidade.slug,
    modalidade: inscricao.modalidade.nome,
    turma: `${inscricao.turma.nome} · ${inscricao.turma.semestre}`,
    horario: `${inscricao.turma.diasTexto} · ${inscricao.turma.horarioTexto}`,
    local: inscricao.turma.local,
    status: inscricao.status.toLowerCase() as Inscricao['status'],
    frequencia: inscricao.frequencia.percentual ?? 0,
    frequenciaPercentual: inscricao.frequencia.percentual,
    alertaFrequencia: inscricao.alertaFrequencia,
    posicao: inscricao.posicaoFila ?? undefined,
    sport: sportPorSlug(inscricao.modalidade.slug),
    protocolo: inscricao.protocolo,
    prazoConfirmacao: inscricao.prazoConfirmacao,
    motivoCancelamento: inscricao.motivoCancelamento,
    agenda: { dias: inscricao.turma.dias, horaInicio: inscricao.turma.horaInicio, horaFim: inscricao.turma.horaFim },
  }
}

const doMock: ItemInscricao[] = inscricoesMock.map((item) => ({
  ...item,
  slug: item.sport === 'volei' ? 'voleibol' : item.sport,
}))

/** Ativa ou aguardando homologação: o aluno já tem a vaga. */
export const emAndamento = (status: Inscricao['status']) => status === 'ativa' || status === 'pendente'

/** Média da frequência das turmas que já têm chamada (modo integrado). */
export function mediaFrequencia(itens: ItemInscricao[]) {
  const valores = itens
    .filter((item) => item.status === 'ativa')
    .map((item) => item.frequenciaPercentual)
    .filter((valor): valor is number => typeof valor === 'number')
  return valores.length ? Math.round(valores.reduce((a, b) => a + b, 0) / valores.length) : null
}

export function useInscricoesAluno() {
  const [itens, setItens] = useState<ItemInscricao[]>(apiHabilitada ? [] : doMock)
  const [carregando, setCarregando] = useState(apiHabilitada)
  const [erro, setErro] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    if (!apiHabilitada) return
    try {
      const { inscricoes } = await inscricoesApi.minhas()
      setItens(inscricoes.map(daApi))
      setErro(null)
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : 'Não foi possível carregar suas inscrições.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  return { itens, carregando, erro, recarregar }
}

const DIAS: DiaSemana[] = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']
const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Próximo encontro entre as turmas em andamento, a partir de `agora`. */
export function proximoTreino(itens: ItemInscricao[], agora = new Date()) {
  const horaAtual = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
  let melhor: { item: ItemInscricao; emDias: number; diaSemana: number } | null = null

  for (const item of itens) {
    if (!emAndamento(item.status) || !item.agenda) continue
    for (const dia of item.agenda.dias) {
      const diaSemana = DIAS.indexOf(dia)
      let emDias = (diaSemana - agora.getDay() + 7) % 7
      if (emDias === 0 && item.agenda.horaInicio <= horaAtual) emDias = 7
      const ganha =
        !melhor ||
        emDias < melhor.emDias ||
        (emDias === melhor.emDias && item.agenda.horaInicio < melhor.item.agenda!.horaInicio)
      if (ganha) melhor = { item, emDias, diaSemana }
    }
  }

  if (!melhor) return null
  const quando = melhor.emDias === 0 ? 'hoje' : melhor.emDias === 1 ? 'amanhã' : NOMES[melhor.diaSemana]
  return { item: melhor.item, quando }
}
