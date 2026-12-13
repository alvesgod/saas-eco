import { Link } from 'react-router-dom'
import { isSupabaseConfigured } from '@/lib/supabase'

export function PlatformHome() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold tracking-tight">LojaFácil</h1>
      <p className="text-neutral-600">Sua loja virtual pronta em minutos, sem precisar de programador.</p>
      <div className="flex gap-3">
        <Link to="/cadastro" className="rounded-lg bg-neutral-900 px-4 py-2 text-white">Criar minha loja</Link>
        <Link to="/entrar" className="rounded-lg border px-4 py-2">Entrar</Link>
      </div>
      {!isSupabaseConfigured && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          Ambiente de desenvolvimento: banco ainda não conectado (.env.local).
        </p>
      )}
    </main>
  )
}
