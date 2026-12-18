import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { useAuth } from '@/features/auth/AuthProvider'

export type MyStore = Pick<Database['public']['Tables']['stores']['Row'], 'id' | 'name' | 'slug' | 'status'> & {
  role: Database['public']['Enums']['member_role']
  /** true quando o admin da plataforma está gerenciando a loja de uma cliente */
  admin?: boolean
}

/** Loja que o admin escolheu em /admin/lojas → "Acessar loja" (só vale para a aba atual). */
export const ADMIN_STORE_KEY = 'lf_admin_store'

export function useMyStores() {
  const { session } = useAuth()
  const [stores, setStores] = useState<MyStore[] | null>(null)
  const [error, setError] = useState(false)

  const reload = useCallback(async () => {
    if (!session) return
    const override = sessionStorage.getItem(ADMIN_STORE_KEY)
    if (override) {
      // Só admin da plataforma: o banco (RLS) também bloqueia qualquer outra pessoa.
      const { data: adm } = await supabase.from('platform_admins').select('user_id').eq('user_id', session.user.id).maybeSingle()
      const { data: s } = adm
        ? await supabase.from('stores').select('id, name, slug, status').eq('id', override).maybeSingle()
        : { data: null }
      if (s) { setStores([{ ...s, role: 'owner', admin: true }]); return }
      sessionStorage.removeItem(ADMIN_STORE_KEY)
    }
    const { data, error } = await supabase
      .from('store_members')
      .select('role, stores(id, name, slug, status)')
      .eq('user_id', session.user.id)
    if (error) { setError(true); return }
    setStores((data ?? []).flatMap((m) => (m.stores ? [{ ...m.stores, role: m.role }] : [])))
  }, [session])

  useEffect(() => { void reload() }, [reload])
  return { stores, error, reload }
}
