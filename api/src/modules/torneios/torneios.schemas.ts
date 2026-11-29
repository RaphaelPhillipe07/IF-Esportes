import { z } from 'zod'
import { FormatoTorneio } from '../../generated/prisma/enums.js'

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD.')
const url = z.url('Link inválido.').max(300)

const camposTorneio = {
  nome: z.string({ error: 'Informe o nome do torneio.' }).trim().min(5, 'Nome muito curto.').max(120),
  modalidadeSlug: z.string().trim().max(60).nullish(),
  descricao: z.string({ error: 'Descreva o torneio.' }).trim().min(20, 'Descreva o torneio (mín. 20 caracteres).').max(2000),
  local: z.string({ error: 'Informe o local.' }).trim().min(3, 'Informe o local.').max(120),
  inicio: data,
  fim: data,
  inscricoesAte: data,
  formatoDescricao: z.string().trim().max(80).nullish(),
  regulamentoUrl: url.nullish(),
}

export const criarTorneioSchema = z
  .object({ ...camposTorneio, formato: z.enum(FormatoTorneio, { error: 'Escolha o formato.' }) })
  .refine((t) => t.inicio <= t.fim, { path: ['fim'], message: 'O término deve ser depois do início.' })
  .refine((t) => t.inscricoesAte <= t.fim, { path: ['inscricoesAte'], message: 'As inscrições devem fechar até o fim do torneio.' })

export const atualizarTorneioSchema = z
  .object({
    nome: camposTorneio.nome.optional(),
    descricao: camposTorneio.descricao.optional(),
    local: camposTorneio.local.optional(),
    inicio: data.optional(),
    fim: data.optional(),
    inscricoesAte: data.optional(),
    formatoDescricao: camposTorneio.formatoDescricao,
    regulamentoUrl: camposTorneio.regulamentoUrl,
    inscricoesAbertas: z.boolean().optional(),
    chavePublicada: z.boolean().optional(),
  })
  .refine((dados) => Object.values(dados).some((valor) => valor !== undefined), 'Nada para atualizar.')

export const inscreverEquipeSchema = z.object({ equipeId: z.uuid('Equipe inválida.') })
export const decidirSchema = z.object({ aprovar: z.boolean() })

const placar = z.coerce.number({ error: 'Informe o placar.' }).int('Placar inteiro.').min(0, 'Placar não pode ser negativo.').max(999)

export const resultadoSchema = z.object({
  placarA: placar,
  placarB: placar,
  status: z.enum(['EM_ANDAMENTO', 'HOMOLOGADA']),
  inicio: z.iso.datetime({ offset: true, error: 'Data e hora inválidas.' }).nullish(),
  local: z.string().trim().max(120).nullish(),
  justificativa: z.string().trim().max(500).optional(),
})

export const participarSchema = z.object({ prova: z.string().trim().max(60).optional() })

export const colocacaoSchema = z.object({
  colocacao: z.coerce.number().int().min(1).max(999).nullable(),
  resultado: z.string().trim().max(40).nullish(),
})

export const slugParam = z.object({ slug: z.string().min(1).max(80) })
export const idParam = z.object({ id: z.uuid('Identificador inválido.') })
export const slugIdParam = z.object({ slug: z.string().min(1).max(80), id: z.uuid('Identificador inválido.') })
