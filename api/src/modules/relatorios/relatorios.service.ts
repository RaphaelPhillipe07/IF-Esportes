import type { StatusInscricao } from '../../generated/prisma/enums.js'
import { agoraLocal } from '../../lib/calendario.js'
import { descreverDias, descreverHorario } from '../../lib/horario.js'
import { prisma } from '../../lib/prisma.js'
import { OCUPAM_VAGA, posicaoNaFila } from '../inscricoes/vagas.js'

/**
 * Relatórios da coordenação (RF-07). Os números saem direto das tabelas
 * (inscrições, turmas, presenças) — "totais conferem com a base".
 */

const DIAS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'] as const
const ROTULO_DIA = { SEG: 'Seg', TER: 'Ter', QUA: 'Qua', QUI: 'Qui', SEX: 'Sex', SAB: 'Sáb' } as const
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const pct = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : 0)
const horaDe = (hora: string) => `${hora.slice(0, 2)}h`

async function turmasComOcupacao(semestre: string) {
  const turmas = await prisma.turma.findMany({ where: { semestre, ativa: true }, include: { modalidade: true }, orderBy: { codigo: 'asc' } })
  const grupos = await prisma.inscricao.groupBy({
    by: ['turmaId', 'status'],
    where: { turmaId: { in: turmas.map((turma) => turma.id) } },
    _count: { _all: true },
  })
  return turmas.map((turma) => {
    const contar = (status: StatusInscricao[]) =>
      grupos.filter((grupo) => grupo.turmaId === turma.id && status.includes(grupo.status)).reduce((total, grupo) => total + grupo._count._all, 0)
    const ocupadas = contar(OCUPAM_VAGA)
    return { ...turma, ocupadas, fila: contar(['FILA']), percentual: pct(ocupadas, turma.capacidade) }
  })
}

/** Painel (RF-07.1 a RF-07.4): indicadores, gráficos e resumo do semestre. */
export async function painel(semestre: string) {
  const turmas = await turmasComOcupacao(semestre)
  const turmaIds = turmas.map((turma) => turma.id)
  const capacidade = turmas.reduce((total, turma) => total + turma.capacidade, 0)
  const ocupadas = turmas.reduce((total, turma) => total + turma.ocupadas, 0)

  const [inscricoesSemestre, pendentes, equipesPendentes, alertas, atleticas, criadas] = await Promise.all([
    prisma.inscricao.count({ where: { turmaId: { in: turmaIds }, status: { not: 'CANCELADA' } } }),
    prisma.inscricao.count({ where: { turmaId: { in: turmaIds }, status: 'PENDENTE' } }),
    prisma.torneioEquipe.count({ where: { status: 'PENDENTE' } }),
    prisma.inscricao.count({ where: { turmaId: { in: turmaIds }, status: 'ATIVA', alertaFrequenciaEm: { not: null } } }),
    prisma.atletica.count({ where: { ativa: true } }),
    prisma.inscricao.findMany({ where: { turmaId: { in: turmaIds } }, select: { criadoEm: true } }),
  ])

  // Inscrições por modalidade (vivas) — RF-07.1
  const porModalidade = new Map<string, number>()
  for (const turma of turmas) porModalidade.set(turma.modalidade.nome, (porModalidade.get(turma.modalidade.nome) ?? 0) + turma.ocupadas + turma.fila)
  const inscritosPorModalidade = [...porModalidade.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)

  // Evolução acumulada por mês de criação
  const porMes = new Map<string, number>()
  for (const { criadoEm } of criadas) {
    const chave = `${criadoEm.getFullYear()}-${String(criadoEm.getMonth()).padStart(2, '0')}`
    porMes.set(chave, (porMes.get(chave) ?? 0) + 1)
  }
  let acumulado = 0
  const evolucao = [...porMes.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([chave, total]) => {
      acumulado += total
      return { label: MESES[Number(chave.slice(5))], value: acumulado }
    })

  // Ocupação por faixa de horário e mapa dia × hora — RF-07.2
  const horas = [...new Set(turmas.map((turma) => horaDe(turma.horaInicio)))].sort()
  const ocupacaoPorHorario = horas.map((hora) => {
    const daHora = turmas.filter((turma) => horaDe(turma.horaInicio) === hora)
    return {
      label: hora,
      value: pct(daHora.reduce((t, x) => t + x.ocupadas, 0), daHora.reduce((t, x) => t + x.capacidade, 0)),
    }
  })
  const mapa = DIAS.map((dia) => ({
    dia: ROTULO_DIA[dia],
    valores: horas.map((hora) => {
      const celula = turmas.filter((turma) => turma.dias.includes(dia) && horaDe(turma.horaInicio) === hora)
      return pct(celula.reduce((t, x) => t + x.ocupadas, 0), celula.reduce((t, x) => t + x.capacidade, 0))
    }),
  }))
  const porEspaco = [...new Set(turmas.map((turma) => turma.local))].map((local) => {
    const doLocal = turmas.filter((turma) => turma.local === local)
    return {
      local,
      turmas: doLocal.length,
      percentual: pct(doLocal.reduce((t, x) => t + x.ocupadas, 0), doLocal.reduce((t, x) => t + x.capacidade, 0)),
    }
  })

  const comFila = turmas.filter((turma) => turma.fila > 0)
  const maiorFaixa = [...ocupacaoPorHorario].sort((a, b) => b.value - a.value)[0]
  const recentes = await prisma.inscricao.findMany({
    where: { turmaId: { in: turmaIds }, status: 'PENDENTE' },
    include: { usuario: { select: { nome: true } }, turma: { include: { modalidade: true } } },
    orderBy: { criadoEm: 'desc' },
    take: 5,
  })

  return {
    semestre,
    indicadores: {
      inscricoes: inscricoesSemestre,
      ocupacaoMedia: pct(ocupadas, capacidade),
      turmasAtivas: turmas.length,
      turmasLotadas: turmas.filter((turma) => turma.ocupadas >= turma.capacidade).length,
      fila: turmas.reduce((total, turma) => total + turma.fila, 0),
      atleticasAtivas: atleticas,
      pendencias: { inscricoes: pendentes, equipes: equipesPendentes },
      alertasFrequencia: alertas,
    },
    inscritosPorModalidade,
    evolucao,
    ocupacaoPorHorario,
    mapaOcupacao: { colunas: horas, linhas: mapa },
    ocupacaoPorEspaco: porEspaco,
    resumo: {
      modalidadeMaisProcurada: inscritosPorModalidade[0] ?? null,
      maiorOcupacao: maiorFaixa ?? null,
      turmasComFila: comFila.map((turma) => `${turma.modalidade.nome} · ${turma.nome}`),
    },
    inscricoesRecentes: recentes.map((item) => ({
      id: item.id,
      atleta: item.usuario.nome,
      modalidade: item.turma.modalidade.nome,
      turma: item.turma.nome,
      criadoEm: item.criadoEm,
    })),
  }
}

export type FiltroInscritos = { modalidade?: string; turmaId?: string; status?: StatusInscricao; de?: string; ate?: string }

/** RF-07.1 — lista de inscritos filtrável (modalidade, turma, status e período). */
export async function inscritos(filtro: FiltroInscritos) {
  const inscricoes = await prisma.inscricao.findMany({
    where: {
      turmaId: filtro.turmaId,
      status: filtro.status,
      turma: filtro.modalidade ? { modalidade: { slug: filtro.modalidade } } : undefined,
      criadoEm: {
        gte: filtro.de ? new Date(`${filtro.de}T00:00:00-03:00`) : undefined,
        lte: filtro.ate ? new Date(`${filtro.ate}T23:59:59-03:00`) : undefined,
      },
    },
    include: { usuario: { select: { nome: true, matricula: true } }, turma: { include: { modalidade: true } } },
    orderBy: [{ turma: { codigo: 'asc' } }, { numero: 'asc' }],
  })
  return inscricoes.map((item) => ({
    aluno: item.usuario.nome,
    matricula: item.usuario.matricula,
    modalidade: item.turma.modalidade.nome,
    turma: item.turma.nome,
    horario: `${descreverDias(item.turma.dias)} ${descreverHorario(item.turma.horaInicio, item.turma.horaFim)}`,
    status: item.status,
    solicitadaEm: item.criadoEm,
  }))
}

/** RF-07.3 — fila de espera com posição e tempo de espera. */
export async function fila() {
  const hoje = Date.now()
  const itens = await prisma.inscricao.findMany({
    where: { status: 'FILA' },
    include: { usuario: { select: { nome: true, matricula: true } }, turma: { include: { modalidade: true } } },
    orderBy: [{ turmaId: 'asc' }, { numero: 'asc' }],
  })
  return Promise.all(
    itens.map(async (item) => ({
      modalidade: item.turma.modalidade.nome,
      turma: item.turma.nome,
      posicao: await posicaoNaFila(prisma, item.turmaId, item.numero),
      aluno: item.usuario.nome,
      matricula: item.usuario.matricula,
      esperaDias: Math.floor((hoje - item.criadoEm.getTime()) / 86_400_000),
      desde: item.criadoEm,
    })),
  )
}

/** RF-07.2 — ocupação por turma (para exportação). */
export async function ocupacao(semestre: string) {
  return (await turmasComOcupacao(semestre)).map((turma) => ({
    modalidade: turma.modalidade.nome,
    turma: turma.nome,
    local: turma.local,
    horario: `${descreverDias(turma.dias)} ${descreverHorario(turma.horaInicio, turma.horaFim)}`,
    capacidade: turma.capacidade,
    ocupadas: turma.ocupadas,
    fila: turma.fila,
    percentual: turma.percentual,
  }))
}

export const semestreAtual = () => {
  const [ano, mes] = agoraLocal().data.split('-').map(Number)
  return `${ano}.${mes <= 6 ? 1 : 2}`
}
