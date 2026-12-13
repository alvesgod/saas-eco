import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { useAuth } from '@/features/auth/AuthProvider'

export type MyStore = Pick<Database['public']['Tables']['stores']['Row'], 'id' | 'name' | 'slug' | 'status'> & {
  role: Database['public']['Enums']['member_role']
}

export function useMyStores() {
  const { session } = useAuth()
  const [stores, setStores] = useState<MyStore[] | null>(null)
  const [error, setError] = useState(false)

  const reload = useCallback(async () => {
    if (!session) return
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
