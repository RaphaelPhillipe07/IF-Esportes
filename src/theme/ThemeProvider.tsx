import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Tema = 'light' | 'dark'

const CHAVE = 'if-esportes-tema'

type Contexto = {
  tema: Tema
  alternar: () => void
}

const ContextoTema = createContext<Contexto | null>(null)

function temaInicial(): Tema {
  if (typeof document === 'undefined') return 'light'
  // O script inline do index.html aplica a classe antes da hidratação.
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(temaInicial)

  useEffect(() => {
    const raiz = document.documentElement
    raiz.classList.toggle('dark', tema === 'dark')
    raiz.style.colorScheme = tema
    try {
      localStorage.setItem(CHAVE, tema)
    } catch {
      // navegador com storage bloqueado: o tema ainda vale para esta sessão
    }
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', tema === 'dark' ? '#08100D' : '#0A4B2C')
  }, [tema])

  const alternar = useCallback(() => {
    setTema((atual) => (atual === 'dark' ? 'light' : 'dark'))
  }, [])

  const valor = useMemo(() => ({ tema, alternar }), [tema, alternar])

  return <ContextoTema.Provider value={valor}>{children}</ContextoTema.Provider>
}

export function useTheme() {
  const contexto = useContext(ContextoTema)
  if (!contexto) throw new Error('useTheme precisa estar dentro de <ThemeProvider>')
  return contexto
}
