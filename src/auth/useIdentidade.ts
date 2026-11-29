import { atleta } from '@/data/mock'
import { apiHabilitada } from '@/lib/api'
import { asset } from '@/lib/assets'
import { useAuth } from './AuthContext'

/**
 * Nome, matrícula e foto exibidos nas telas do aluno. No modo integrado vêm
 * do usuário logado (sem foto, então as telas mostram as iniciais); no modo
 * protótipo, do atleta de demonstração do mock.
 */
export function useIdentidade() {
  const { usuario } = useAuth()

  if (apiHabilitada && usuario) {
    return {
      nome: usuario.nome,
      matricula: usuario.matricula,
      detalhe: usuario.email,
      foto: null,
      iniciais: usuario.nome
        .split(/\s+/)
        .filter(Boolean)
        .map((parte) => parte[0])
        .slice(0, 2)
        .join('')
        .toUpperCase(),
    }
  }

  return {
    nome: atleta.nome,
    matricula: atleta.matricula,
    detalhe: atleta.periodo,
    foto: asset('/images/atleta.jpg'),
    iniciais: 'MC',
  }
}
