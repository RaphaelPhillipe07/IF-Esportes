import type { StatusInscricao } from '../../generated/prisma/enums.js'
import { registrarLog } from '../../lib/auditoria.js'
import { enviarEmail, type Email } from '../../lib/email.js'
import type { Tx } from '../../lib/prisma.js'

/**
 * Regras de vagas e fila de espera (RN-01), usadas pelas inscrições e pela
 * edição de turmas. Todas as funções recebem a transação corrente e assumem
 * que a linha da turma já está travada com `travarTurma` — assim duas
 * requisições simultâneas nunca disputam a mesma última vaga.
 */

/** Status que ocupam uma vaga da turma. */
export const OCUPAM_VAGA: StatusInscricao[] = ['PENDENTE', 'ATIVA']
/** Status de uma inscrição "viva" (ocupando vaga ou aguardando na fila). */
export const VIVAS: StatusInscricao[] = ['PENDENTE', 'ATIVA', 'FILA']

/** Prazo para o aluno promovido da fila confirmar a vaga. */
export const PRAZO_CONFIRMACAO_HORAS = 24

/**
 * Trava a linha da turma até o fim da transação (SELECT … FOR UPDATE).
 * Retorna a turma ou null se ela não existir.
 */
export async function travarTurma(tx: Tx, turmaId: string) {
  const linhas = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM turmas WHERE id = ${turmaId}::uuid FOR UPDATE`
  if (!linhas.length) return null
  return tx.turma.findUnique({ where: { id: turmaId }, include: { modalidade: true } })
}

export async function contarOcupacao(tx: Tx, turmaId: string) {
  const [ocupadas, fila] = await Promise.all([
    tx.inscricao.count({ where: { turmaId, status: { in: OCUPAM_VAGA } } }),
    tx.inscricao.count({ where: { turmaId, status: 'FILA' } }),
  ])
  return { ocupadas, fila }
}

/** Posição (1, 2, 3…) de uma inscrição na fila: ordem de chegada pelo número sequencial. */
export async function posicaoNaFila(tx: Tx, turmaId: string, numero: number) {
  return (await tx.inscricao.count({ where: { turmaId, status: 'FILA', numero: { lt: numero } } })) + 1
}

/**
 * Enquanto houver vaga e gente na fila, promove o primeiro da fila para
 * PENDENTE com prazo de confirmação. Os e-mails são devolvidos para serem
 * enviados só depois do commit (`enviarAvisos`).
 */
export async function promoverDaFila(tx: Tx, turmaId: string): Promise<Email[]> {
  const turma = await tx.turma.findUniqueOrThrow({ where: { id: turmaId }, include: { modalidade: true } })
  const avisos: Email[] = []
  let { ocupadas } = await contarOcupacao(tx, turmaId)

  while (ocupadas < turma.capacidade) {
    const proxima = await tx.inscricao.findFirst({
      where: { turmaId, status: 'FILA' },
      orderBy: { numero: 'asc' },
      include: { usuario: true },
    })
    if (!proxima) break

    const prazo = new Date(Date.now() + PRAZO_CONFIRMACAO_HORAS * 3_600_000)
    await tx.inscricao.update({ where: { id: proxima.id }, data: { status: 'PENDENTE', prazoConfirmacao: prazo } })
    await registrarLog(
      {
        usuarioId: proxima.usuarioId,
        acao: 'INSCRICAO_PROMOVIDA_DA_FILA',
        entidade: 'Inscricao',
        entidadeId: proxima.id,
        detalhes: { turma: turma.codigo, prazoConfirmacao: prazo.toISOString() },
      },
      tx,
    )
    avisos.push({
      para: proxima.usuario.email,
      assunto: `IF Esportes — abriu uma vaga em ${turma.modalidade.nome}`,
      texto: [
        `Olá, ${proxima.usuario.nome.split(' ')[0]}!`,
        '',
        `Abriu uma vaga em ${turma.modalidade.nome} · ${turma.nome} e você era o próximo da fila.`,
        `Confirme em "Minhas inscrições" até ${prazo.toLocaleString('pt-BR', { timeZone: 'America/Maceio' })}.`,
        'Depois desse prazo a vaga passa para o próximo da fila.',
      ].join('\n'),
    })
    ocupadas++
  }

  return avisos
}

/**
 * Cancela promoções cujo prazo de confirmação venceu e repassa as vagas.
 * Executado de forma "preguiçosa" antes de qualquer operação que conte vagas
 * da turma, dispensando um agendador (cron) no MVP.
 */
export async function expirarPromocoesVencidas(tx: Tx, turmaId: string): Promise<Email[]> {
  const vencidas = await tx.inscricao.findMany({
    where: { turmaId, status: 'PENDENTE', prazoConfirmacao: { lt: new Date() } },
    select: { id: true, usuarioId: true },
  })
  if (!vencidas.length) return []

  await tx.inscricao.updateMany({
    where: { id: { in: vencidas.map((item) => item.id) } },
    data: { status: 'CANCELADA', canceladaEm: new Date(), motivoCancelamento: 'Prazo de confirmação expirado.' },
  })
  for (const item of vencidas) {
    await registrarLog(
      { usuarioId: item.usuarioId, acao: 'INSCRICAO_EXPIRADA', entidade: 'Inscricao', entidadeId: item.id },
      tx,
    )
  }
  return promoverDaFila(tx, turmaId)
}

export async function enviarAvisos(avisos: Email[]) {
  await Promise.all(avisos.map(enviarEmail))
}
