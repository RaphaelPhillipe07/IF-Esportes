import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Loader2, ShieldAlert } from 'lucide-react'
import { apiHabilitada, type Papel } from '@/lib/api'
import { ButtonLink } from '@/components/ui'
import { inicioPorPapel, useAuth } from './AuthContext'

/**
 * Guarda de rota do front: sem login → /entrar (voltando depois para a página
 * pedida); papel fora da lista → tela de acesso negado.
 *
 * Isto é só experiência de uso — quem garante a segurança é a API, que
 * valida o JWT e o papel em toda rota privada (middlewares autenticar/autorizar).
 * No modo protótipo (sem API) as telas ficam abertas para a galeria.
 */
export function RotaProtegida({ papeis, children }: { papeis: Papel[]; children: ReactNode }) {
  const { usuario, carregando } = useAuth()
  const location = useLocation()

  if (!apiHabilitada) return <>{children}</>

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-ink-400" role="status">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden /> Carregando sessão…
      </div>
    )
  }

  if (!usuario) {
    const destino = `${location.pathname}${location.search}`
    return <Navigate to={`/entrar?redirect=${encodeURIComponent(destino)}`} replace />
  }

  if (!papeis.includes(usuario.papel)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-paper px-4 text-center">
        <ShieldAlert className="h-10 w-10 text-danger" aria-hidden />
        <h1 className="font-display text-2xl font-bold text-ink-950">Acesso negado</h1>
        <p className="max-w-sm text-[13px] text-ink-500">
          Seu perfil não tem permissão para esta área. Se precisar de acesso, fale com a coordenação de esportes.
        </p>
        <ButtonLink to={inicioPorPapel[usuario.papel]} size="md">
          Ir para a minha área
        </ButtonLink>
      </div>
    )
  }

  return <>{children}</>
}
