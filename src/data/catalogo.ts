import { useEffect, useState } from 'react'
import { apiHabilitada, catalogoApi, type CategoriaModalidadeApi, type ModalidadeApi, type TurmaApi } from '@/lib/api'
import { modalidades as modalidadesMock } from './mock'
import type { Modalidade, SportKey, Turma } from './types'

/**
 * Catálogo de modalidades usado pelas telas. No modo protótipo devolve o
 * mock; no modo integrado busca a API e sobrepõe ao mock as turmas, vagas e
 * situação reais — os textos e imagens continuam vindo do mock. Modalidades
 * cadastradas depois pela coordenação (fora do mock) entram no fim da lista.
 */

function turmaDaApi(turma: TurmaApi): Turma {
  return {
    id: turma.codigo,
    apiId: turma.id,
    nome: turma.nome,
    dias: turma.diasTexto,
    horario: turma.horarioTexto,
    local: turma.local,
    vagas: turma.capacidade,
    inscritos: turma.ocupadas,
    fila: turma.fila,
    status: turma.situacao,
    agenda: { dias: turma.dias, horaInicio: turma.horaInicio, horaFim: turma.horaFim },
  }
}

/** Rótulo, ícone e arte padrão de cada categoria, para modalidades que não existem no mock. */
const porCategoria: Record<CategoriaModalidadeApi, { categoria: Modalidade['categoria']; sport: SportKey }> = {
  COLETIVA: { categoria: 'Coletiva', sport: 'futsal' },
  INDIVIDUAL: { categoria: 'Individual', sport: 'atletismo' },
  AQUATICA: { categoria: 'Aquática', sport: 'natacao' },
  COMBATE: { categoria: 'Combate', sport: 'judo' },
  MENTAL: { categoria: 'Mental', sport: 'xadrez' },
  PRAIA: { categoria: 'Praia', sport: 'praia' },
}

/** Modalidade cadastrada pela coordenação na API: textos vêm dela, imagem da categoria. */
function modalidadeNova(real: ModalidadeApi): Modalidade {
  const { categoria, sport } = porCategoria[real.categoria]
  const turmas = real.turmas.map(turmaDaApi)
  return {
    slug: real.slug,
    nome: real.nome,
    categoria,
    descricao: real.descricao,
    resumo: real.descricao.length > 120 ? `${real.descricao.slice(0, 117)}…` : real.descricao,
    local: real.local,
    dias: [...new Set(turmas.map((turma) => turma.dias))],
    horarios: [...new Set(turmas.map((turma) => turma.horario))],
    instrutor: real.instrutor,
    vagas: real.capacidade,
    inscritos: real.ocupadas,
    nivel: 'Todos os níveis',
    status: real.situacao,
    inscricoesAbertas: real.inscricoesAbertas,
    prerequisitos: [],
    equipamentos: [],
    imagem: modalidadesMock.find((item) => item.sport === sport)?.imagem ?? '',
    sport,
    turmas,
  }
}

function mesclar(apiModalidades: ModalidadeApi[]): Modalidade[] {
  const doMock = modalidadesMock.map((modalidade) => {
    const real = apiModalidades.find((item) => item.slug === modalidade.slug)
    if (!real) return modalidade
    return {
      ...modalidade,
      vagas: real.capacidade,
      inscritos: real.ocupadas,
      status: real.situacao,
      inscricoesAbertas: real.inscricoesAbertas,
      turmas: real.turmas.map(turmaDaApi),
    }
  })
  const novas = apiModalidades.filter((real) => !modalidadesMock.some((item) => item.slug === real.slug)).map(modalidadeNova)
  return [...doMock, ...novas]
}

let cache: Modalidade[] | null = apiHabilitada ? null : modalidadesMock
let carregamento: Promise<void> | null = null
const ouvintes = new Set<() => void>()

/** Busca o catálogo de novo (após inscrever, cancelar ou criar turma). */
export function recarregarCatalogo() {
  if (!apiHabilitada) return Promise.resolve()
  carregamento = catalogoApi
    .listar()
    .then(({ modalidades }) => {
      cache = mesclar(modalidades)
    })
    .catch(() => {
      cache ??= modalidadesMock // API fora do ar: mantém a navegação com o mock
    })
    .finally(() => {
      carregamento = null
      ouvintes.forEach((ouvinte) => ouvinte())
    })
  return carregamento
}

export function useModalidades() {
  const [, forcarRender] = useState(0)

  useEffect(() => {
    const ouvinte = () => forcarRender((n) => n + 1)
    ouvintes.add(ouvinte)
    if (apiHabilitada && !carregamento) void recarregarCatalogo()
    return () => {
      ouvintes.delete(ouvinte)
    }
  }, [])

  return { modalidades: cache ?? [], carregando: cache === null }
}
