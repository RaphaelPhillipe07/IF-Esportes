import type { StatusEncomenda } from '../../generated/prisma/enums.js'
import { registrarLog } from '../../lib/auditoria.js'
import { deData, paraData } from '../../lib/calendario.js'
import { AppError, naoEncontrado, semPermissao } from '../../lib/erros.js'
import { prisma } from '../../lib/prisma.js'
import type { Ator } from '../torneios/torneios.service.js'

/**
 * Loja e materiais da atlética (RF-14). O representante gerencia só a
 * própria atlética; a coordenação (ADMIN) pode consultar e agir em qualquer uma.
 */

function atleticaDoAtor(ator: Ator, atleticaId?: string) {
  if (ator.papel === 'ADMIN') {
    if (!atleticaId) throw new AppError(400, 'ATLETICA_OBRIGATORIA', 'Informe a atlética.', { atleticaId: ['Obrigatório.'] })
    return atleticaId
  }
  if (!ator.atleticaId) throw semPermissao('Seu usuário não está vinculado a uma atlética.')
  return ator.atleticaId
}

function exigirDono(ator: Ator, registro: { atleticaId: string }) {
  if (ator.papel !== 'ADMIN' && registro.atleticaId !== ator.atleticaId) throw semPermissao('Este item é de outra atlética.')
}

const ORDEM_ENCOMENDA: StatusEncomenda[] = ['ABERTA', 'FECHADA', 'ENTREGUE']

export async function painel(ator: Ator, atleticaId?: string) {
  const id = ator.papel === 'ADMIN' && !atleticaId ? undefined : atleticaDoAtor(ator, atleticaId)
  const onde = id ? { atleticaId: id } : {}
  const [produtos, encomendas, materiais] = await Promise.all([
    prisma.produto.findMany({ where: onde, orderBy: [{ categoria: 'asc' }, { nome: 'asc' }] }),
    prisma.encomenda.findMany({ where: onde, include: { produto: { select: { nome: true } } }, orderBy: { prazo: 'asc' } }),
    prisma.material.findMany({ where: onde, orderBy: { nome: 'asc' } }),
  ])
  return {
    produtos: produtos.map((produto) => ({
      id: produto.id,
      nome: produto.nome,
      categoria: produto.categoria,
      precoCentavos: produto.precoCentavos,
      estoque: produto.estoque,
      estoqueMinimo: produto.estoqueMinimo,
      estoqueBaixo: produto.estoque <= produto.estoqueMinimo,
    })),
    encomendas: encomendas.map((encomenda) => ({
      id: encomenda.id,
      produtoId: encomenda.produtoId,
      item: encomenda.produto.nome,
      quantidade: encomenda.quantidade,
      personalizacao: encomenda.personalizacao,
      prazo: deData(encomenda.prazo),
      status: encomenda.status,
    })),
    materiais: materiais.map((material) => ({
      id: material.id,
      nome: material.nome,
      quantidade: material.quantidade,
      responsavel: material.responsavel,
      status: material.status,
      emprestadoPara: material.emprestadoPara,
      emprestadoEm: material.emprestadoEm,
    })),
  }
}

// ── Produtos e estoque (RF-14.1) ─────────────────────────────────────────

export async function criarProduto(
  ator: Ator,
  dados: { nome: string; categoria: string; precoCentavos: number; estoque: number; estoqueMinimo: number; atleticaId?: string },
  ip?: string,
) {
  const atleticaId = atleticaDoAtor(ator, dados.atleticaId)
  if (await prisma.produto.findUnique({ where: { atleticaId_nome: { atleticaId, nome: dados.nome } } })) {
    throw new AppError(409, 'PRODUTO_DUPLICADO', 'Já existe um item com este nome na loja.', { nome: ['Escolha outro nome.'] })
  }
  const { atleticaId: _ignorado, ...campos } = dados
  const produto = await prisma.produto.create({ data: { ...campos, atleticaId } })
  await registrarLog({ usuarioId: ator.id, acao: 'PRODUTO_CRIADO', entidade: 'Produto', entidadeId: produto.id, detalhes: campos, ip })
  return produto
}

/**
 * Ajusta preço/mínimo e movimenta o estoque (entrada positiva, saída
 * negativa). A saída é atômica e nunca deixa o estoque negativo.
 */
export async function atualizarProduto(
  ator: Ator,
  id: string,
  dados: { precoCentavos?: number; estoqueMinimo?: number; movimento?: number },
  ip?: string,
) {
  const produto = await prisma.produto.findUnique({ where: { id } })
  if (!produto) throw naoEncontrado('Item')
  exigirDono(ator, produto)

  if (dados.movimento && dados.movimento < 0) {
    // UPDATE condicional: só baixa se houver saldo (duas vendas simultâneas não deixam negativo).
    const { count } = await prisma.produto.updateMany({
      where: { id, estoque: { gte: -dados.movimento } },
      data: { estoque: { increment: dados.movimento } },
    })
    if (!count) throw new AppError(409, 'ESTOQUE_INSUFICIENTE', `Estoque insuficiente: há ${produto.estoque} unidade(s).`, { movimento: ['Maior que o estoque.'] })
  } else if (dados.movimento) {
    await prisma.produto.update({ where: { id }, data: { estoque: { increment: dados.movimento } } })
  }
  const atualizado = await prisma.produto.update({
    where: { id },
    data: { precoCentavos: dados.precoCentavos, estoqueMinimo: dados.estoqueMinimo },
  })
  await registrarLog({
    usuarioId: ator.id,
    acao: dados.movimento ? 'ESTOQUE_MOVIMENTADO' : 'PRODUTO_ATUALIZADO',
    entidade: 'Produto',
    entidadeId: id,
    detalhes: { antes: { estoque: produto.estoque, precoCentavos: produto.precoCentavos }, depois: { estoque: atualizado.estoque, precoCentavos: atualizado.precoCentavos }, movimento: dados.movimento ?? 0 },
    ip,
  })
  return { ...atualizado, estoqueBaixo: atualizado.estoque <= atualizado.estoqueMinimo }
}

// ── Encomendas coletivas (RF-14.2) ───────────────────────────────────────

export async function criarEncomenda(
  ator: Ator,
  dados: { produtoId: string; quantidade: number; personalizacao?: string; prazo: string },
  ip?: string,
) {
  const produto = await prisma.produto.findUnique({ where: { id: dados.produtoId } })
  if (!produto) throw naoEncontrado('Item')
  exigirDono(ator, produto)
  const encomenda = await prisma.encomenda.create({
    data: {
      atleticaId: produto.atleticaId,
      produtoId: produto.id,
      quantidade: dados.quantidade,
      personalizacao: dados.personalizacao || null,
      prazo: paraData(dados.prazo),
      criadaPorId: ator.id,
    },
  })
  await registrarLog({ usuarioId: ator.id, acao: 'ENCOMENDA_CRIADA', entidade: 'Encomenda', entidadeId: encomenda.id, detalhes: { item: produto.nome, ...dados }, ip })
  return encomenda
}

export async function avancarEncomenda(ator: Ator, id: string, status: StatusEncomenda, ip?: string) {
  const encomenda = await prisma.encomenda.findUnique({ where: { id } })
  if (!encomenda) throw naoEncontrado('Encomenda')
  exigirDono(ator, encomenda)
  if (ORDEM_ENCOMENDA.indexOf(status) !== ORDEM_ENCOMENDA.indexOf(encomenda.status) + 1) {
    throw new AppError(409, 'TRANSICAO_INVALIDA', 'A encomenda só avança: aberta → fechada → entregue.')
  }
  await prisma.encomenda.update({ where: { id }, data: { status } })
  await registrarLog({ usuarioId: ator.id, acao: 'ENCOMENDA_ATUALIZADA', entidade: 'Encomenda', entidadeId: id, detalhes: { antes: encomenda.status, depois: status }, ip })
  return { id, status }
}

// ── Materiais esportivos (RF-14.3) ───────────────────────────────────────

export async function criarMaterial(ator: Ator, dados: { nome: string; quantidade: number; responsavel: string; atleticaId?: string }, ip?: string) {
  const atleticaId = atleticaDoAtor(ator, dados.atleticaId)
  const { atleticaId: _ignorado, ...campos } = dados
  const material = await prisma.material.create({ data: { ...campos, atleticaId } })
  await registrarLog({ usuarioId: ator.id, acao: 'MATERIAL_CRIADO', entidade: 'Material', entidadeId: material.id, detalhes: campos, ip })
  return material
}

export async function emprestarMaterial(ator: Ator, id: string, para: string | null, ip?: string) {
  const material = await prisma.material.findUnique({ where: { id } })
  if (!material) throw naoEncontrado('Material')
  exigirDono(ator, material)
  const devolver = para === null
  if (devolver && material.status !== 'EMPRESTADO') throw new AppError(409, 'NAO_EMPRESTADO', 'Este material não está emprestado.')
  if (!devolver && material.status === 'EMPRESTADO') {
    throw new AppError(409, 'JA_EMPRESTADO', `Já está emprestado para ${material.emprestadoPara}.`)
  }
  await prisma.material.update({
    where: { id },
    data: devolver
      ? { status: 'DISPONIVEL', emprestadoPara: null, emprestadoEm: null }
      : { status: 'EMPRESTADO', emprestadoPara: para, emprestadoEm: new Date() },
  })
  await registrarLog({
    usuarioId: ator.id,
    acao: devolver ? 'MATERIAL_DEVOLVIDO' : 'MATERIAL_EMPRESTADO',
    entidade: 'Material',
    entidadeId: id,
    detalhes: { para: para ?? material.emprestadoPara },
    ip,
  })
}
