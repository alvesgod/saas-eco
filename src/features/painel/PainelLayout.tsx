import { useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { Banners } from './Banners'
import { Pages } from './Pages'
import { OrderDetail, OrderList } from './Orders'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { storeUrl } from '@/lib/tenant'
import { cn } from '@/lib/utils'
import { FullPageLoading, RequireAuth } from '@/features/auth/AuthProvider'
import { NewStoreWizard } from './NewStoreWizard'
import { useMyStores } from './useMyStores'
import { StoreContext, useStore } from './StoreContext'
import { ProductList } from './produtos/ProductList'
import { ProductForm } from './produtos/ProductForm'
import { StoreSettings } from './StoreSettings'

const ROOT = import.meta.env.VITE_ROOT_DOMAIN ?? ''
const STATUS = { draft: 'Rascunho — só você vê', active: 'No ar', suspended: 'Suspensa', cancelled: 'Cancelada' } as const

export function PainelLayout() {
  return <RequireAuth><Painel /></RequireAuth>
}

function Painel() {
  const { stores, error, reload } = useMyStores()
  if (error) return <main className="p-6"><Notice tone="error">Não foi possível carregar sua loja. Recarregue a página.</Notice></main>
  if (!stores) return <FullPageLoading />
  if (stores.length === 0) return <NewStoreWizard onCreated={reload} />
  const store = stores[0]
  const tabs = [['/painel', 'Início'], ['/painel/pedidos', 'Pedidos'], ['/painel/produtos', 'Produtos'], ['/painel/banners', 'Banners'], ['/painel/paginas', 'Páginas'], ['/painel/configuracoes', 'Configurações']] as const
  return (
    <StoreContext.Provider value={{ store, reload }}>
      <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-5 px-4 py-5">
        <header className="flex items-center justify-between">
          <span className="truncate font-semibold">{store.name}</span>
          <Button variant="ghost" onClick={() => supabase.auth.signOut()}>Sair</Button>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b">
          {tabs.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/painel'} className={({ isActive }) => cn('whitespace-nowrap border-b-2 px-3 py-2 text-sm',
              isActive ? 'border-neutral-900 font-medium' : 'border-transparent text-neutral-500')}>{label}</NavLink>
          ))}
        </nav>
        <Routes>
          <Route index element={<StoreHome />} />
          <Route path="produtos" element={<ProductList />} />
          <Route path="produtos/novo" element={<ProductForm />} />
          <Route path="produtos/:id" element={<ProductForm />} />
          <Route path="configuracoes" element={<StoreSettings />} />
          <Route path="banners" element={<Banners />} />
          <Route path="paginas" element={<Pages />} />
          <Route path="pedidos" element={<OrderList />} />
          <Route path="pedidos/:id" element={<OrderDetail />} />
        </Routes>
      </div>
    </StoreContext.Provider>
  )
}

function StoreHome() {
  const { store, reload } = useStore()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const url = storeUrl(store.slug, ROOT, window.location.origin)

  async function publish() {
    setBusy(true); setError('')
    const { error } = await supabase.rpc('publish_store', { p_store_id: store.id })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    reload()
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl border p-5">
        <p className="text-sm text-neutral-600">{STATUS[store.status]}</p>
        <a className="break-all font-medium underline" href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '')}</a>
        {error && <Notice tone="error">{error}</Notice>}
        {store.status === 'draft' && store.role === 'owner' && (
          <Button onClick={publish} disabled={busy}>{busy ? 'Publicando…' : 'Colocar loja no ar'}</Button>
        )}
        <Button variant="outline" onClick={() => navigator.clipboard?.writeText(url)}>Copiar link da loja</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <NavLink to="produtos/novo" className="rounded-2xl border p-5 hover:bg-neutral-50">
          <p className="font-medium">Cadastrar produto</p><p className="text-sm text-neutral-500">Fotos, cores, preço e estoque</p>
        </NavLink>
        <NavLink to="configuracoes" className="rounded-2xl border p-5 hover:bg-neutral-50">
          <p className="font-medium">Configurar loja</p><p className="text-sm text-neutral-500">WhatsApp, Instagram, cores e logo</p>
        </NavLink>
      </div>
    </section>
  )
}
