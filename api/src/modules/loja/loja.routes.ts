import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { StatusEncomenda } from '../../generated/prisma/enums.js'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import { carregarAtor } from '../torneios/torneios.service.js'
import * as loja from './loja.service.js'

/** /api/loja — estoque, encomendas e materiais da atlética (RF-14). */
export const lojaRoutes = Router()

lojaRoutes.use(autenticar, autorizar('ATLETICA', 'ADMIN'))

const idParam = z.object({ id: z.uuid('Identificador inválido.') })
const inteiro = (minimo: number, mensagem: string) => z.coerce.number({ error: mensagem }).int(mensagem).min(minimo, mensagem).max(100_000)
const ator = (req: Request) => carregarAtor(req.usuario!)

lojaRoutes.get('/', async (req: Request, res: Response) => {
  const { atleticaId } = z.object({ atleticaId: z.uuid().optional() }).parse(req.query)
  res.json({ loja: await loja.painel(await ator(req), atleticaId) })
})

lojaRoutes.post('/produtos', async (req: Request, res: Response) => {
  const dados = z
    .object({
      nome: z.string({ error: 'Informe o nome.' }).trim().min(3, 'Nome muito curto.').max(100),
      categoria: z.string({ error: 'Informe a categoria.' }).trim().min(3, 'Informe a categoria.').max(40),
      precoCentavos: inteiro(0, 'Preço inválido.'),
      estoque: inteiro(0, 'Estoque inválido.'),
      estoqueMinimo: inteiro(0, 'Mínimo inválido.'),
      atleticaId: z.uuid().optional(),
    })
    .parse(req.body)
  res.status(201).json({ produto: await loja.criarProduto(await ator(req), dados, req.ip) })
})

lojaRoutes.patch('/produtos/:id', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const dados = z
    .object({
      precoCentavos: inteiro(0, 'Preço inválido.').optional(),
      estoqueMinimo: inteiro(0, 'Mínimo inválido.').optional(),
      movimento: z.coerce.number().int('Quantidade inteira.').min(-100_000).max(100_000).refine((n) => n !== 0, 'Informe a quantidade.').optional(),
    })
    .parse(req.body)
  res.json({ produto: await loja.atualizarProduto(await ator(req), id, dados, req.ip) })
})

lojaRoutes.post('/encomendas', async (req: Request, res: Response) => {
  const dados = z
    .object({
      produtoId: z.uuid('Escolha o item.'),
      quantidade: inteiro(1, 'Quantidade mínima de 1.'),
      personalizacao: z.string().trim().max(300).optional(),
      prazo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe o prazo.'),
    })
    .parse(req.body)
  res.status(201).json({ encomenda: await loja.criarEncomenda(await ator(req), dados, req.ip) })
})

lojaRoutes.patch('/encomendas/:id', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const { status } = z.object({ status: z.enum(StatusEncomenda) }).parse(req.body)
  res.json({ encomenda: await loja.avancarEncomenda(await ator(req), id, status, req.ip) })
})

lojaRoutes.post('/materiais', async (req: Request, res: Response) => {
  const dados = z
    .object({
      nome: z.string({ error: 'Informe o material.' }).trim().min(3, 'Nome muito curto.').max(100),
      quantidade: inteiro(1, 'Quantidade mínima de 1.'),
      responsavel: z.string({ error: 'Informe o responsável.' }).trim().min(3, 'Informe o responsável.').max(120),
      atleticaId: z.uuid().optional(),
    })
    .parse(req.body)
  res.status(201).json({ material: await loja.criarMaterial(await ator(req), dados, req.ip) })
})

lojaRoutes.post('/materiais/:id/emprestar', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const { para } = z.object({ para: z.string({ error: 'Para quem?' }).trim().min(3, 'Informe para quem.').max(120) }).parse(req.body)
  await loja.emprestarMaterial(await ator(req), id, para, req.ip)
  res.status(204).end()
})

lojaRoutes.post('/materiais/:id/devolver', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  await loja.emprestarMaterial(await ator(req), id, null, req.ip)
  res.status(204).end()
})
