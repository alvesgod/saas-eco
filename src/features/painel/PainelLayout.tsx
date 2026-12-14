import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { supabase } from '@/lib/supabase'
import { storeUrl } from '@/lib/tenant'
import { friendlyError } from '@/lib/errors'
import { FullPageLoading, RequireAuth } from '@/features/auth/AuthProvider'
import { NewStoreWizard } from './NewStoreWizard'
import { useMyStores, type MyStore } from './useMyStores'

const ROOT = import.meta.env.VITE_ROOT_DOMAIN ?? ''
const STATUS: Record<MyStore['status'], string> = {
  draft: 'Rascunho — só você vê', active: 'No ar', suspended: 'Suspensa', cancelled: 'Cancelada',
}

export function PainelLayout() {
  return <RequireAuth><Painel /></RequireAuth>
}

function Painel() {
  const { stores, error, reload } = useMyStores()
  if (error) return <main className="p-6"><Notice tone="error">Não foi possível carregar sua loja. Recarregue a página.</Notice></main>
  if (!stores) return <FullPageLoading />
  if (stores.length === 0) return <NewStoreWizard onCreated={reload} />
  return <StoreHome store={stores[0]} onChange={reload} />
}

function StoreHome({ store, onChange }: { store: MyStore; onChange: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function publish() {
    setBusy(true); setError('')
    const { error } = await supabase.rpc('publish_store', { p_store_id: store.id })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    onChange()
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-5 py-8">
      <header className="flex items-center justify-between">
        <span className="font-semibold">LojaFácil</span>
        <Button variant="ghost" onClick={() => supabase.auth.signOut()}>Sair</Button>
      </header>
      <section className="flex flex-col gap-3 rounded-2xl border p-5">
        <h1 className="text-2xl font-semibold tracking-tight">{store.name}</h1>
        <p className="text-sm text-neutral-600">{STATUS[store.status]}</p>
        <a className="break-all text-sm underline" href={storeUrl(store.slug, ROOT, window.location.origin)} target="_blank" rel="noreferrer">
          {storeUrl(store.slug, ROOT, window.location.origin).replace(/^https?:\/\//, '')}</a>
        {error && <Notice tone="error">{error}</Notice>}
        {store.status === 'draft' && store.role === 'owner' && (
          <Button onClick={publish} disabled={busy}>{busy ? 'Publicando…' : 'Colocar loja no ar'}</Button>
        )}
      </section>
      <Notice>Próximos passos: cadastro de produtos, cores e logo (em construção).</Notice>
    </main>
  )
}
