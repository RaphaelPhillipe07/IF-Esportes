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
  return usuarios.map((usuario) => ({
    ...usuarioPublico(usuario),
    atleticaId: usuario.atleticaId,
    emailVerificado: Boolean(usuario.emailVerificadoEm),
  }))
}

/**
 * RF-01.4 / RN-05 — permissões elevadas só são atribuídas pelo ADMIN.
 * Trocar o papel derruba as sessões do usuário, para que o novo papel valha
 * no próximo login (o JWT antigo expira em no máximo ACCESS_TOKEN_MINUTOS).
 */
export async function alterarPapel(atorId: string, usuarioId: string, papel: Papel, atleticaId: string | undefined, ip?: string) {
  if (atorId === usuarioId) {
    throw new AppError(409, 'OPERACAO_NAO_PERMITIDA', 'Você não pode alterar o próprio papel.')
  }
  const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } })
  if (!usuario) throw naoEncontrado('Usuário')
  // RN-05: representante de atlética precisa estar vinculado a uma atlética existente.
  if (papel === 'ATLETICA') {
    if (!atleticaId) throw new AppError(400, 'ATLETICA_OBRIGATORIA', 'Escolha a atlética que o usuário vai representar.', { atleticaId: ['Obrigatório.'] })
    if (!(await prisma.atletica.findUnique({ where: { id: atleticaId } }))) throw naoEncontrado('Atlética')
  }

  const [atualizado] = await prisma.$transaction([
    prisma.usuario.update({ where: { id: usuarioId }, data: { papel, atleticaId: papel === 'ATLETICA' ? atleticaId : null } }),
    prisma.sessao.updateMany({ where: { usuarioId, revogadaEm: null }, data: { revogadaEm: new Date() } }),
  ])
  await registrarLog({
    usuarioId: atorId,
    acao: 'PAPEL_ALTERADO',
    entidade: 'Usuario',
    entidadeId: usuarioId,
    detalhes: { antes: usuario.papel, depois: papel, atleticaId: papel === 'ATLETICA' ? atleticaId : null },
    ip,
  })
  return usuarioPublico(atualizado)
}

/** RN-05 — atléticas são criadas pela coordenação. */
export async function listarAtleticas() {
  const atleticas = await prisma.atletica.findMany({
    include: {
      representantes: { select: { id: true, nome: true } },
      _count: { select: { equipes: true } },
      equipes: { select: { _count: { select: { atletas: true } } } },
    },
    orderBy: { nome: 'asc' },
  })
  return atleticas.map((atletica) => ({
    id: atletica.id,
    nome: atletica.nome,
    curso: atletica.curso,
    ativa: atletica.ativa,
    representantes: atletica.representantes,
    equipes: atletica._count.equipes,
    atletas: atletica.equipes.reduce((total, equipe) => total + equipe._count.atletas, 0),
  }))
}

export async function criarAtletica(atorId: string, dados: { nome: string; curso?: string }, ip?: string) {
  if (await prisma.atletica.findUnique({ where: { nome: dados.nome } })) {
    throw new AppError(409, 'ATLETICA_DUPLICADA', 'Já existe uma atlética com este nome.', { nome: ['Escolha outro nome.'] })
  }
  const atletica = await prisma.atletica.create({ data: { nome: dados.nome, curso: dados.curso ?? null } })
  await registrarLog({ usuarioId: atorId, acao: 'ATLETICA_CRIADA', entidade: 'Atletica', entidadeId: atletica.id, detalhes: dados, ip })
  return atletica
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
