import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { EMPRESA } from '@/config/empresa'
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
import { ADMIN_STORE_KEY, useMyStores } from './useMyStores'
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
        {store.admin && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>Modo admin: você está gerenciando a loja de uma cliente. Tudo fica registrado.</span>
            <button className="font-medium underline" onClick={() => { sessionStorage.removeItem(ADMIN_STORE_KEY); window.location.assign('/admin/lojas') }}>Sair do modo admin</button>
          </div>
        )}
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
    const { error } = store.admin
      ? await supabase.rpc('admin_set_store_status', { p_store_id: store.id, p_status: 'active' })
      : await supabase.rpc('publish_store', { p_store_id: store.id })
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
      <Checklist />
      <div className="grid gap-3 sm:grid-cols-2">
        <NavLink to="produtos/novo" className="rounded-2xl border p-5 hover:bg-neutral-50">
          <p className="font-medium">Cadastrar produto</p><p className="text-sm text-neutral-500">Fotos, cores, preço e estoque</p>
        </NavLink>
        <NavLink to="configuracoes" className="rounded-2xl border p-5 hover:bg-neutral-50">
          <p className="font-medium">Configurar loja</p><p className="text-sm text-neutral-500">WhatsApp, Instagram, cores e logo</p>
        </NavLink>
      </div>
      {EMPRESA.whatsappContato && (
        <a href={`https://wa.me/55${EMPRESA.whatsappContato}?text=${encodeURIComponent(`Oi! Tenho a loja "${store.name}" na LojaFácil e quero ajuda para montar.`)}`}
          target="_blank" rel="noreferrer" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 hover:bg-emerald-100">
          <p className="font-medium text-emerald-900">Quer que a gente monte sua loja?</p>
          <p className="text-sm text-emerald-800">Fale com a gente no WhatsApp: a gente cadastra tudo e deixa sua loja pronta para vender.</p>
        </a>
      )}
    </section>
  )
}

type Step = { done: boolean; label: string; to: string }

function Checklist() {
  const { store } = useStore()
  const [steps, setSteps] = useState<Step[] | null>(null)
  useEffect(() => {
    void (async () => {
      const [{ data: s }, { count }] = await Promise.all([
        supabase.from('stores').select('logo_path, settings').eq('id', store.id).single(),
        supabase.from('products').select('id', { count: 'exact', head: true }).eq('store_id', store.id).eq('status', 'active'),
      ])
      const st = (s?.settings ?? {}) as { whatsapp?: string; legal?: { name?: string; document?: string } }
      setSteps([
        { done: !!s?.logo_path, label: 'Envie a logo da loja', to: 'configuracoes' },
        { done: !!st.whatsapp, label: 'Informe o WhatsApp que recebe os pedidos', to: 'configuracoes' },
        { done: !!(st.legal?.name && st.legal?.document), label: 'Preencha os dados do vendedor (exigido por lei)', to: 'configuracoes' },
        { done: (count ?? 0) > 0, label: 'Cadastre e publique seu primeiro produto', to: 'produtos/novo' },
        { done: store.status === 'active', label: 'Coloque a loja no ar', to: '/painel' },
      ])
    })()
  }, [store.id, store.status])
  if (!steps || steps.every((x) => x.done)) return null
  const n = steps.filter((x) => x.done).length
  return (
    <div className="flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex items-center justify-between">
        <p className="font-medium">Primeiros passos</p>
        <span className="text-sm text-neutral-500">{n} de {steps.length}</span>
      </div>
      <div className="h-1.5 rounded-full bg-neutral-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${(n / steps.length) * 100}%` }} /></div>
      <ul className="flex flex-col gap-1">
        {steps.map((x) => (
          <li key={x.label}>
            <NavLink to={x.to} className={cn('flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-neutral-50', x.done && 'text-neutral-400 line-through')}>
              <span aria-hidden className={cn('grid size-5 place-items-center rounded-full border text-xs', x.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-neutral-300')}>{x.done ? '✓' : ''}</span>
              {x.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
