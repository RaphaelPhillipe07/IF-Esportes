import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  aoMudarSessao,
  apiHabilitada,
  authApi,
  definirAccessToken,
  renovarSessao,
  type Papel,
  type SessaoApi,
  type UsuarioApi,
} from '@/lib/api'

type AuthContexto = {
  usuario: UsuarioApi | null
  /** true enquanto tentamos restaurar a sessão pelo cookie ao abrir o app. */
  carregando: boolean
  entrar: (email: string, senha: string) => Promise<UsuarioApi>
  abrirSessao: (sessao: SessaoApi) => void
  sair: () => Promise<void>
}

const Contexto = createContext<AuthContexto | null>(null)

/** Área inicial de cada papel após o login. */
export const inicioPorPapel: Record<Papel, string> = { ALUNO: '/app', ATLETICA: '/gestao', ADMIN: '/admin' }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioApi | null>(null)
  const [carregando, setCarregando] = useState(apiHabilitada)

  useEffect(() => {
    if (!apiHabilitada) return
    aoMudarSessao(setUsuario)
    // Recarregou a página? O access token (memória) se perdeu, mas o cookie
    // httpOnly continua: pedimos um novo token para restaurar a sessão.
    renovarSessao().finally(() => setCarregando(false))
    return () => aoMudarSessao(null)
  }, [])

  const abrirSessao = useCallback((sessao: SessaoApi) => {
    definirAccessToken(sessao.accessToken)
    setUsuario(sessao.usuario)
  }, [])

  const entrar = useCallback(
    async (email: string, senha: string) => {
      const sessao = await authApi.login(email, senha)
      abrirSessao(sessao)
      return sessao.usuario
    },
    [abrirSessao],
  )

  const sair = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      definirAccessToken(null)
      setUsuario(null)
    }
  }, [])

  const valor = useMemo(() => ({ usuario, carregando, entrar, abrirSessao, sair }), [usuario, carregando, entrar, abrirSessao, sair])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useAuth() {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return contexto
}
