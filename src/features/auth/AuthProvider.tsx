import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

type AuthState = { session: Session | null; loading: boolean }
const AuthContext = createContext<AuthState>({ session: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true })
  useEffect(() => {
    consumeSessionFromHash().then(() => supabase.auth.getSession())
      .then(({ data }) => setState({ session: data.session, loading: false }))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setState({ session, loading: false }))
    return () => data.subscription.unsubscribe()
  }, [])
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

/**
 * Links gerados pelo servidor (convite do admin, links do painel do Supabase) voltam com a sessão
 * no fragmento da URL (#access_token=...). O cliente em modo PKCE não lê esse formato, então
 * validamos com o servidor (setSession confere o token) e limpamos a URL em seguida.
 */
export async function consumeSessionFromHash(): Promise<void> {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const access_token = hash.get('access_token')
  const refresh_token = hash.get('refresh_token')
  if (!access_token || !refresh_token) return
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  await supabase.auth.setSession({ access_token, refresh_token })
}

export function FullPageLoading() {
  return <div className="flex min-h-dvh items-center justify-center text-neutral-500" aria-busy="true">Carregando…</div>
}

/** Exige login. A segurança real está no banco (RLS); isto só organiza a navegação. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageLoading />
  if (!session) return <Navigate to={`/entrar?voltar=${encodeURIComponent(location.pathname)}`} replace />
  return <>{children}</>
}

/** Só aceita caminhos internos no redirecionamento pós-login (evita redirecionar para site externo). */
export function safeRedirect(path: string | null, fallback = '/painel'): string {
  return path && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') ? path : fallback
}
