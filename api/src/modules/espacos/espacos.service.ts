import { registrarLog } from '../../lib/auditoria.js'
import { agoraLocal, deData, diaDaSemana, paraData, somarDias } from '../../lib/calendario.js'
import { AppError, naoEncontrado, semPermissao } from '../../lib/erros.js'
import { descreverHorario, horariosConflitam } from '../../lib/horario.js'
import { prisma } from '../../lib/prisma.js'
import type { Ator } from '../torneios/torneios.service.js'

/**
 * Espaços e reservas (RF-13). A grade do espaço junta as aulas das turmas
 * que usam o espaço (turmas.local = espaços.nome) e as reservas pontuais.
 */

const mesmoLocal = (nome: string) => ({ local: { equals: nome, mode: 'insensitive' as const } })

/** Situação agora: ocupado (aula/reserva acontecendo), reservado (mais tarde hoje) ou livre. */
async function situacaoAgora(espaco: { id: string; nome: string }) {
  const agora = agoraLocal()
  const [turmas, reservas] = await Promise.all([
    prisma.turma.findMany({ where: { ativa: true, ...mesmoLocal(espaco.nome), dias: { has: agora.diaSemana } }, include: { modalidade: true } }),
    prisma.reserva.findMany({ where: { espacoId: espaco.id, status: 'CONFIRMADA', data: paraData(agora.data) } }),
  ])
  const emCurso = (inicio: string, fim: string) => inicio <= agora.hora && agora.hora < fim
  const blocos = [
    ...turmas.map((turma) => ({ inicio: turma.horaInicio, fim: turma.horaFim, titulo: `${turma.modalidade.nome} · ${turma.nome}` })),
    ...reservas.map((reserva) => ({ inicio: reserva.horaInicio, fim: reserva.horaFim, titulo: reserva.finalidade })),
  ].sort((a, b) => a.inicio.localeCompare(b.inicio))
  const atual = blocos.find((bloco) => emCurso(bloco.inicio, bloco.fim))
  const proximaReserva = reservas.find((reserva) => reserva.horaInicio > agora.hora)
  return {
    status: atual ? ('ocupado' as const) : proximaReserva ? ('reservado' as const) : ('livre' as const),
    agora: atual?.titulo ?? null,
    hoje: blocos.map((bloco) => `${descreverHorario(bloco.inicio, bloco.fim)} · ${bloco.titulo}`),
  }
}

/** RF-13.1 / RF-13.2 — espaços com situação de agora e a agenda de hoje. */
export async function listar() {
  const espacos = await prisma.espaco.findMany({ where: { ativo: true }, orderBy: { nome: 'asc' } })
  return Promise.all(
    espacos.map(async (espaco) => ({
      id: espaco.id,
      nome: espaco.nome,
      tipo: espaco.tipo,
      capacidade: espaco.capacidade,
      responsavel: espaco.responsavel,
      ...(await situacaoAgora(espaco)),
    })),
  )
}

export async function criar(atorId: string, dados: { nome: string; tipo: string; capacidade: number; responsavel: string }, ip?: string) {
  if (await prisma.espaco.findUnique({ where: { nome: dados.nome } })) {
    throw new AppError(409, 'ESPACO_DUPLICADO', 'Já existe um espaço com este nome.', { nome: ['Escolha outro nome.'] })
  }
  const espaco = await prisma.espaco.create({ data: dados })
  await registrarLog({ usuarioId: atorId, acao: 'ESPACO_CRIADO', entidade: 'Espaco', entidadeId: espaco.id, detalhes: dados, ip })
  return espaco
}

/** RF-13.2 — grade semanal (segunda a domingo) com aulas e reservas. */
export async function agenda(espacoId: string, semana?: string) {
  const espaco = await prisma.espaco.findUnique({ where: { id: espacoId } })
  if (!espaco) throw naoEncontrado('Espaço')

  // Segunda-feira da semana pedida (ou da atual).
  const referencia = semana ?? agoraLocal().data
  const recuo = (paraData(referencia).getUTCDay() + 6) % 7
  const segunda = somarDias(referencia, -recuo)
  const datas = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i))

  const [turmas, reservas] = await Promise.all([
    prisma.turma.findMany({ where: { ativa: true, ...mesmoLocal(espaco.nome) }, include: { modalidade: true } }),
    prisma.reserva.findMany({
      where: { espacoId, status: 'CONFIRMADA', data: { gte: paraData(datas[0]), lte: paraData(datas[6]) } },
      include: { solicitante: { select: { nome: true } } },
    }),
  ])

  return {
    espaco: { id: espaco.id, nome: espaco.nome },
    semana: segunda,
    dias: datas.map((data) => {
      const dia = diaDaSemana(data)
      const itens = [
        ...turmas
          .filter((turma) => turma.dias.includes(dia))
          .map((turma) => ({ tipo: 'aula' as const, id: turma.id, titulo: `${turma.modalidade.nome} · ${turma.nome}`, inicio: turma.horaInicio, fim: turma.horaFim, responsavel: turma.modalidade.instrutor })),
        ...reservas
          .filter((reserva) => deData(reserva.data) === data)
          .map((reserva) => ({ tipo: 'reserva' as const, id: reserva.id, titulo: reserva.finalidade, inicio: reserva.horaInicio, fim: reserva.horaFim, responsavel: reserva.solicitante.nome })),
      ].sort((a, b) => a.inicio.localeCompare(b.inicio))
      return { data, dia, itens }
    }),
  }
}

/**
 * RF-13.3 — reserva sem sobreposição. Bloqueia se colidir com outra reserva
 * confirmada ou com a aula de uma turma no mesmo espaço e dia da semana.
 */
export async function reservar(ator: Ator, espacoId: string, dados: { data: string; horaInicio: string; horaFim: string; finalidade: string }, ip?: string) {
  const espaco = await prisma.espaco.findUnique({ where: { id: espacoId } })
  if (!espaco || !espaco.ativo) throw naoEncontrado('Espaço')
  const agora = agoraLocal()
  if (dados.data < agora.data || (dados.data === agora.data && dados.horaInicio <= agora.hora)) {
    throw new AppError(400, 'DATA_PASSADA', 'Escolha um horário futuro.', { data: ['Data/horário já passou.'] })
  }

  const dia = diaDaSemana(dados.data)
  const faixa = { dias: [dia], horaInicio: dados.horaInicio, horaFim: dados.horaFim }

  return prisma.$transaction(async (tx) => {
    // Trava o espaço: duas reservas simultâneas para o mesmo horário não passam juntas.
    await tx.$queryRaw`SELECT id FROM espacos WHERE id = ${espacoId}::uuid FOR UPDATE`

    const aula = (await tx.turma.findMany({ where: { ativa: true, ...mesmoLocal(espaco.nome) }, include: { modalidade: true } })).find((turma) =>
      horariosConflitam(turma, faixa),
    )
    if (aula) {
      throw new AppError(409, 'CONFLITO_COM_AULA', `Conflito com a aula de ${aula.modalidade.nome} · ${aula.nome} (${descreverHorario(aula.horaInicio, aula.horaFim)}).`, {
        horaInicio: ['Horário ocupado pela grade de aulas.'],
      })
    }
    const outra = (await tx.reserva.findMany({ where: { espacoId, status: 'CONFIRMADA', data: paraData(dados.data) } })).find((reserva) =>
      horariosConflitam({ dias: [dia], horaInicio: reserva.horaInicio, horaFim: reserva.horaFim }, faixa),
    )
    if (outra) {
      throw new AppError(409, 'CONFLITO_COM_RESERVA', `Já existe a reserva "${outra.finalidade}" (${descreverHorario(outra.horaInicio, outra.horaFim)}).`, {
        horaInicio: ['Horário já reservado.'],
      })
    }

    const reserva = await tx.reserva.create({ data: { espacoId, ...dados, data: paraData(dados.data), solicitanteId: ator.id } })
    await registrarLog({ usuarioId: ator.id, acao: 'RESERVA_CRIADA', entidade: 'Reserva', entidadeId: reserva.id, detalhes: { espaco: espaco.nome, ...dados }, ip }, tx)
    return { id: reserva.id, status: reserva.status }
  })
}

export async function cancelarReserva(ator: Ator, reservaId: string, ip?: string) {
  const reserva = await prisma.reserva.findUnique({ where: { id: reservaId } })
  if (!reserva) throw naoEncontrado('Reserva')
  if (reserva.solicitanteId !== ator.id && ator.papel !== 'ADMIN') throw semPermissao('Só quem reservou ou a coordenação pode cancelar.')
  if (reserva.status === 'CANCELADA') throw new AppError(409, 'JA_CANCELADA', 'Esta reserva já foi cancelada.')
  await prisma.reserva.update({ where: { id: reservaId }, data: { status: 'CANCELADA' } })
  await registrarLog({ usuarioId: ator.id, acao: 'RESERVA_CANCELADA', entidade: 'Reserva', entidadeId: reservaId, ip })
}
