import type { GeneroEquipe } from '../../generated/prisma/enums.js'
import { registrarLog } from '../../lib/auditoria.js'
import { AppError, naoEncontrado, semPermissao } from '../../lib/erros.js'
import { prisma } from '../../lib/prisma.js'
import { FREQUENCIA_MINIMA, resumoFrequencia } from '../presencas/frequencia.js'
import { ELENCO, statusDoTorneio, type Ator } from '../torneios/torneios.service.js'

function exigirAtletica(ator: Ator, atleticaId: string) {
  if (ator.papel === 'ADMIN') return
  if (ator.papel !== 'ATLETICA' || ator.atleticaId !== atleticaId) throw semPermissao('Você só gerencia equipes da sua atlética.')
}

/** Equipes da atlética do representante (ADMIN vê todas), com elenco e frequência de cada atleta. */
export async function listar(ator: Ator) {
  if (ator.papel === 'ATLETICA' && !ator.atleticaId) return []
  const equipes = await prisma.equipe.findMany({
    where: ator.papel === 'ADMIN' ? {} : { atleticaId: ator.atleticaId! },
    include: {
      atletica: { select: { id: true, nome: true } },
      modalidade: { select: { id: true, slug: true, nome: true } },
      atletas: { include: { usuario: { select: { id: true, nome: true, matricula: true } } }, orderBy: { usuario: { nome: 'asc' } } },
      inscricoes: { include: { torneio: { select: { slug: true, nome: true, inicio: true, fim: true } } } },
    },
    orderBy: { nome: 'asc' },
  })

  return Promise.all(
    equipes.map(async (equipe) => {
      // Frequência do atleta na turma da mesma modalidade (se ele treina nela).
      const turmas = await prisma.inscricao.findMany({
        where: { usuarioId: { in: equipe.atletas.map((item) => item.usuarioId) }, status: 'ATIVA', turma: { modalidadeId: equipe.modalidadeId } },
        select: { usuarioId: true, turmaId: true },
      })
      const atletas = await Promise.all(
        equipe.atletas.map(async (item) => {
          const turma = turmas.find((t) => t.usuarioId === item.usuarioId)
          const frequencia = turma ? (await resumoFrequencia(prisma, item.usuarioId, turma.turmaId)).percentual : null
          return {
            usuarioId: item.usuario.id,
            nome: item.usuario.nome,
            matricula: item.usuario.matricula,
            posicao: item.posicao,
            frequencia,
            situacao: frequencia !== null && frequencia < FREQUENCIA_MINIMA ? ('Atenção' as const) : ('Ativo' as const),
          }
        }),
      )
      return {
        id: equipe.id,
        nome: equipe.nome,
        atletica: equipe.atletica,
        modalidade: equipe.modalidade,
        genero: equipe.genero,
        tecnico: equipe.tecnico,
        atletas,
        elenco: { ...ELENCO, atual: atletas.length, aptaParaTorneio: atletas.length >= ELENCO.minimo && atletas.length <= ELENCO.maximo },
        torneios: equipe.inscricoes.map((inscricao) => ({
          slug: inscricao.torneio.slug,
          nome: inscricao.torneio.nome,
          status: inscricao.status,
          situacaoTorneio: statusDoTorneio(inscricao.torneio),
        })),
      }
    }),
  )
}

export async function criar(
  ator: Ator,
  dados: { nome: string; modalidadeSlug: string; genero: GeneroEquipe; tecnico: string; atleticaId?: string },
  ip?: string,
) {
  const atleticaId = ator.papel === 'ADMIN' ? dados.atleticaId : ator.atleticaId
  if (!atleticaId) throw new AppError(400, 'ATLETICA_OBRIGATORIA', 'Informe a atlética da equipe.', { atleticaId: ['Obrigatório.'] })
  exigirAtletica(ator, atleticaId)

  const modalidade = await prisma.modalidade.findUnique({ where: { slug: dados.modalidadeSlug } })
  if (!modalidade) throw new AppError(400, 'MODALIDADE_INVALIDA', 'Modalidade não encontrada.', { modalidadeSlug: ['Modalidade inválida.'] })
  if (await prisma.equipe.findUnique({ where: { nome: dados.nome } })) {
    throw new AppError(409, 'EQUIPE_DUPLICADA', 'Já existe uma equipe com este nome.', { nome: ['Escolha outro nome.'] })
  }

  const equipe = await prisma.equipe.create({
    data: { nome: dados.nome, atleticaId, modalidadeId: modalidade.id, genero: dados.genero, tecnico: dados.tecnico },
  })
  await registrarLog({ usuarioId: ator.id, acao: 'EQUIPE_CRIADA', entidade: 'Equipe', entidadeId: equipe.id, detalhes: { nome: dados.nome, modalidade: modalidade.slug }, ip })
  return { id: equipe.id, nome: equipe.nome }
}

/** RF-04.4 / RN-08 — vincula atleta pela matrícula: no máximo 14 e uma equipe por modalidade. */
export async function adicionarAtleta(ator: Ator, equipeId: string, dados: { matricula: string; posicao?: string }, ip?: string) {
  const equipe = await prisma.equipe.findUnique({ where: { id: equipeId }, include: { _count: { select: { atletas: true } } } })
  if (!equipe) throw naoEncontrado('Equipe')
  exigirAtletica(ator, equipe.atleticaId)
  if (equipe._count.atletas >= ELENCO.maximo) {
    throw new AppError(409, 'ELENCO_COMPLETO', `A equipe já tem o máximo de ${ELENCO.maximo} atletas (RN-08).`)
  }

  const usuario = await prisma.usuario.findUnique({ where: { matricula: dados.matricula } })
  if (!usuario || usuario.papel !== 'ALUNO' || !usuario.emailVerificadoEm) {
    throw new AppError(404, 'ATLETA_NAO_ENCONTRADO', 'Nenhum aluno com vínculo validado tem esta matrícula.', { matricula: ['Matrícula não encontrada.'] })
  }

  const outra = await prisma.equipeAtleta.findUnique({
    where: { modalidadeId_usuarioId: { modalidadeId: equipe.modalidadeId, usuarioId: usuario.id } },
    include: { equipe: { select: { nome: true } } },
  })
  if (outra) {
    throw new AppError(409, 'ATLETA_EM_OUTRA_EQUIPE', `${usuario.nome} já joga em ${outra.equipe.nome} nesta modalidade (RN-08).`, {
      matricula: ['Atleta já vinculado a outra equipe da modalidade.'],
    })
  }

  await prisma.equipeAtleta.create({
    data: { equipeId, usuarioId: usuario.id, modalidadeId: equipe.modalidadeId, posicao: dados.posicao ?? null },
  })
  await registrarLog({ usuarioId: ator.id, acao: 'ATLETA_VINCULADO', entidade: 'Equipe', entidadeId: equipeId, detalhes: { atleta: usuario.id }, ip })
  return { usuarioId: usuario.id, nome: usuario.nome }
}

export async function removerAtleta(ator: Ator, equipeId: string, usuarioId: string, ip?: string) {
  const equipe = await prisma.equipe.findUnique({ where: { id: equipeId } })
  if (!equipe) throw naoEncontrado('Equipe')
  exigirAtletica(ator, equipe.atleticaId)
  const { count } = await prisma.equipeAtleta.deleteMany({ where: { equipeId, usuarioId } })
  if (!count) throw naoEncontrado('Atleta na equipe')
  await registrarLog({ usuarioId: ator.id, acao: 'ATLETA_DESVINCULADO', entidade: 'Equipe', entidadeId: equipeId, detalhes: { atleta: usuarioId }, ip })
}
