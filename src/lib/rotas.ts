import { useLocation } from 'react-router-dom'

/**
 * Base das telas de modalidades. Dentro da área do aluno (`/app/...`) a
 * navegação continua no AppShell; no site público, continua no layout público.
 * Isso evita que o aluno logado caia na rota pública ao abrir o catálogo.
 */
export function useBaseModalidades() {
  const { pathname } = useLocation()
  const naAreaDoAluno = pathname === '/app' || pathname.startsWith('/app/')
  return {
    naAreaDoAluno,
    base: naAreaDoAluno ? '/app/modalidades' : '/modalidades',
    inicio: naAreaDoAluno ? '/app' : '/',
  }
}
