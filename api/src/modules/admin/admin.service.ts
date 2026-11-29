import type { Papel } from '../../generated/prisma/enums.js'
import { registrarLog } from '../../lib/auditoria.js'
import { AppError, naoEncontrado } from '../../lib/erros.js'
import { prisma } from '../../lib/prisma.js'
import { usuarioPublico } from '../auth/auth.service.js'

export async function listarUsuarios(busca?: string) {
  const usuarios = await prisma.usuario.findMany({
    where: busca
      ? { OR: [{ nome: { contains: busca, mode: 'insensitive' } }, { email: { contains: busca, mode: 'insensitive' } }] }
      : undefined,
    orderBy: { nome: 'asc' },
    take: 100,
  })
  return usuarios.map((usuario) => ({ ...usuarioPublico(usuario), emailVerificado: Boolean(usuario.emailVerificadoEm) }))
}

/**
 * RF-01.4 / RN-05 — permissões elevadas só são atribuídas pelo ADMIN.
 * Trocar o papel derruba as sessões do usuário, para que o novo papel valha
 * no próximo login (o JWT antigo expira em no máximo ACCESS_TOKEN_MINUTOS).
 */
export async function alterarPapel(atorId: string, usuarioId: string, papel: Papel, ip?: string) {
  if (atorId === usuarioId) {
    throw new AppError(409, 'OPERACAO_NAO_PERMITIDA', 'Você não pode alterar o próprio papel.')
  }
  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } })
  if (!usuario) throw naoEncontrado('Usuário')

  const [atualizado] = await prisma.$transaction([
    prisma.usuario.update({ where: { id: usuarioId }, data: { papel } }),
    prisma.sessao.updateMany({ where: { usuarioId, revogadaEm: null }, data: { revogadaEm: new Date() } }),
  ])
  await registrarLog({
    usuarioId: atorId,
    acao: 'PAPEL_ALTERADO',
    entidade: 'Usuario',
    entidadeId: usuarioId,
    detalhes: { antes: usuario.papel, depois: papel },
    ip,
  })
  return usuarioPublico(atualizado)
}

/** RF-12 — últimas ações registradas, com o autor. */
export async function listarAuditoria(limite: number) {
  const logs = await prisma.logAuditoria.findMany({
    orderBy: { criadoEm: 'desc' },
    take: limite,
    include: { usuario: { select: { nome: true, papel: true } } },
  })
  return logs.map((log) => ({
    id: log.id,
    criadoEm: log.criadoEm,
    acao: log.acao,
    entidade: log.entidade,
    entidadeId: log.entidadeId,
    detalhes: log.detalhes,
    ip: log.ip,
    usuario: log.usuario,
  }))
}
