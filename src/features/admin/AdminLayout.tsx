import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { FullPageLoading, RequireAuth, useAuth } from '@/features/auth/AuthProvider'
import { AdminOverview } from './AdminOverview'
import { AdminStores } from './AdminStores'
import { AdminImplementations } from './AdminImplementations'

// Painel da plataforma. A tela só organiza: toda permissão é verificada no banco
// (RLS + funções que exigem platform_admins).
export function AdminLayout() {
  return <RequireAuth><AdminGate /></RequireAuth>
}

function AdminGate() {
  const { session } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  useEffect(() => {
    supabase.from('platform_admins').select('user_id').eq('user_id', session!.user.id).maybeSingle()
      .then(({ data }) => setIsAdmin(Boolean(data)))
  }, [session])
  if (isAdmin === null) return <FullPageLoading />
  if (!isAdmin) return <main className="p-6"><Notice tone="error">Acesso restrito à administração do LojaFácil.</Notice></main>

  const tabs = [['/admin', 'Visão geral'], ['/admin/lojas', 'Lojas'], ['/admin/implantacoes', 'Implantações']] as const
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between">
        <span className="font-semibold">LojaFácil · Admin</span>
        <Button variant="ghost" onClick={() => supabase.auth.signOut()}>Sair</Button>
      </header>
      <nav className="flex gap-1 overflow-x-auto border-b">
        {tabs.map(([to, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => cn('whitespace-nowrap border-b-2 px-3 py-2 text-sm',
            isActive ? 'border-neutral-900 font-medium' : 'border-transparent text-neutral-500')}>{label}</NavLink>
        ))}
      </nav>
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="lojas" element={<AdminStores />} />
        <Route path="implantacoes" element={<AdminImplementations />} />
      </Routes>
    </div>
  )
}
