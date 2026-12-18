import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { formatBRL } from '@/lib/money'
import { friendlyError } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { STATUS_LABEL } from '@/features/loja/Checkout'
import { whatsappLink } from '@/features/loja/data'
import { useStore } from './StoreContext'

type Status = 'pending_payment' | 'paid' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded'
type Order = {
  id: string; number: number; status: Status; created_at: string; subtotal_cents: number; shipping_cents: number; total_cents: number
  customer_snapshot: { name?: string; phone?: string; email?: string | null }
  shipping_address: Record<string, string | null> | null
  shipping_method: { method?: string; to_combine?: boolean; free?: boolean } | null
  tracking_code: string | null; notes: string | null; public_token: string
  order_items: { id: string; product_name: string; variant_label: string | null; unit_price_cents: number; quantity: number; total_cents: number }[]
}
const TONE: Record<Status, string> = {
  pending_payment: 'bg-amber-100 text-amber-900', paid: 'bg-emerald-100 text-emerald-900', preparing: 'bg-sky-100 text-sky-900',
  shipped: 'bg-indigo-100 text-indigo-900', delivered: 'bg-neutral-200 text-neutral-800', cancelled: 'bg-red-100 text-red-800', refunded: 'bg-red-100 text-red-800',
}
const FILTERS = { novos: ['pending_payment'], andamento: ['paid', 'preparing', 'shipped'], finalizados: ['delivered', 'cancelled', 'refunded'] } as const
const date = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function Badge({ s }: { s: Status }) {
  return <span className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', TONE[s])}>{STATUS_LABEL[s]}</span>
}

export function OrderList() {
  const { store } = useStore()
  const [items, setItems] = useState<Order[] | null>(null)
  const [error, setError] = useState(false)
  const [filter, setFilter] = useState<keyof typeof FILTERS | 'todos'>('novos')
  useEffect(() => {
    supabase.from('orders').select('id, number, status, created_at, total_cents, customer_snapshot')
      .eq('store_id', store.id).order('created_at', { ascending: false }).limit(300)
      .then(({ data, error }) => (error ? setError(true) : setItems(data as unknown as Order[])))
  }, [store.id])
  if (error) return <Notice tone="error">Não foi possível carregar os pedidos.</Notice>
  if (!items) return <p className="text-neutral-500">Carregando…</p>
  const count = (k: keyof typeof FILTERS) => items.filter((o) => (FILTERS[k] as readonly string[]).includes(o.status)).length
  const list = filter === 'todos' ? items : items.filter((o) => (FILTERS[filter] as readonly string[]).includes(o.status))
  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {([['novos', `Novos (${count('novos')})`], ['andamento', `Em andamento (${count('andamento')})`], ['finalizados', 'Finalizados'], ['todos', 'Todos']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={cn('whitespace-nowrap rounded-full border px-3 py-1.5 text-sm', filter === k ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300')}>{l}</button>
        ))}
      </div>
      {items.length === 0 && <Notice>Ainda não há pedidos. Quando uma cliente finalizar a compra na sua loja, o pedido aparece aqui.</Notice>}
      {items.length > 0 && list.length === 0 && <p className="text-sm text-neutral-500">Nenhum pedido neste filtro.</p>}
      <ul className="flex flex-col divide-y rounded-2xl border">
        {list.map((o) => (
          <li key={o.id}>
            <Link to={o.id} className="flex items-center justify-between gap-3 p-4 hover:bg-neutral-50">
              <span className="flex flex-col">
                <span className="font-medium">#{o.number} · {o.customer_snapshot?.name}</span>
                <span className="text-sm text-neutral-500">{date(o.created_at)} · {formatBRL(o.total_cents)}</span>
              </span>
              <Badge s={o.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

const NEXT: Partial<Record<Status, { to: Status; label: string }[]>> = {
  pending_payment: [{ to: 'paid', label: 'Confirmar pagamento' }],
  paid: [{ to: 'preparing', label: 'Em preparação' }, { to: 'shipped', label: 'Marcar como enviado' }],
  preparing: [{ to: 'shipped', label: 'Marcar como enviado' }],
  shipped: [{ to: 'delivered', label: 'Marcar como entregue' }],
}

export function OrderDetail() {
  const { id } = useParams()
  const { store } = useStore()
  const [o, setO] = useState<Order | null>(null)
  const [tracking, setTracking] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)

  async function load() {
    const { data } = await supabase.from('orders')
      .select('id, number, status, created_at, subtotal_cents, shipping_cents, total_cents, customer_snapshot, shipping_address, shipping_method, tracking_code, notes, public_token, order_items(id, product_name, variant_label, unit_price_cents, quantity, total_cents)')
      .eq('store_id', store.id).eq('id', id!).maybeSingle()
    if (!data) return setNotFound(true)
    setO(data as unknown as Order); setTracking((data as unknown as Order).tracking_code ?? '')
  }
  useEffect(() => { load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function setStatus(to: Status) {
    if (to === 'cancelled' && !confirm('Cancelar este pedido? Se o estoque já tinha sido baixado, ele volta.')) return
    setBusy(true); setError('')
    const patch: { status: Status; tracking_code?: string | null } = { status: to }
    if (to === 'shipped') patch.tracking_code = tracking.trim() || null
    const { error } = await supabase.from('orders').update(patch).eq('id', o!.id)
    setBusy(false)
    if (error) return setError(friendlyError(error))
    load()
  }

  if (notFound) return <Notice tone="error">Pedido não encontrado.</Notice>
  if (!o) return <p className="text-neutral-500">Carregando…</p>
  const c = o.customer_snapshot ?? {}
  const a = o.shipping_address
  const sm = o.shipping_method
  const ship = sm?.method === 'pickup' ? 'Retirada' : sm?.free ? 'Frete grátis' : sm?.to_combine ? 'Frete a combinar' : formatBRL(o.shipping_cents)
  const publicLink = `${window.location.origin}/loja/${store.slug}/pedido/${o.public_token}`
  const msg = `Olá, ${c.name?.split(' ')[0] ?? ''}! Aqui é da ${store.name}, sobre o seu pedido #${o.number}.`

  return (
    <div className="flex flex-col gap-5">
      <Link to="/painel/pedidos" className="text-sm text-neutral-500">← Pedidos</Link>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Pedido #{o.number}</h2>
        <Badge s={o.status} />
      </div>
      <p className="text-sm text-neutral-500">{date(o.created_at)}</p>
      {error && <Notice tone="error">{error}</Notice>}

      <section className="rounded-2xl border p-4">
        <h3 className="mb-2 font-medium">Cliente</h3>
        <p>{c.name}</p>
        {c.phone && <a className="text-sm text-emerald-700 underline" href={whatsappLink(c.phone, msg)} target="_blank" rel="noreferrer">WhatsApp: {c.phone}</a>}
        {c.email && <p className="text-sm text-neutral-600">{c.email}</p>}
        <p className="mt-2 text-sm">{ship}</p>
        {a && <p className="text-sm text-neutral-600">{a.street}, {a.number}{a.complement ? ` — ${a.complement}` : ''}{a.district ? `, ${a.district}` : ''} · {a.city}/{a.uf} · CEP {a.cep}</p>}
        {o.notes && <p className="mt-2 rounded-lg bg-neutral-50 p-2 text-sm">Obs.: {o.notes}</p>}
      </section>

      <section className="rounded-2xl border p-4 text-sm">
        {o.order_items.map((i) => (
          <p key={i.id} className="flex justify-between gap-3 py-1"><span>{i.quantity}× {i.product_name}{i.variant_label ? ` (${i.variant_label})` : ''}</span><span>{formatBRL(i.total_cents)}</span></p>
        ))}
        <p className="mt-2 flex justify-between border-t pt-2"><span>Frete</span><span>{ship}</span></p>
        <p className="mt-1 flex justify-between text-base font-semibold"><span>Total</span><span>{formatBRL(o.total_cents)}</span></p>
      </section>

      {(o.status === 'paid' || o.status === 'preparing') && (
        <label className="flex flex-col gap-1 text-sm">Código de rastreio (opcional)
          <input className="h-11 rounded-lg border border-neutral-300 px-3 text-base" value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={60} />
        </label>
      )}
      {o.tracking_code && o.status !== 'paid' && o.status !== 'preparing' && <p className="text-sm">Rastreio: <strong>{o.tracking_code}</strong></p>}

      <div className="flex flex-wrap gap-2">
        {(NEXT[o.status] ?? []).map((n) => <Button key={n.to} disabled={busy} onClick={() => setStatus(n.to)}>{n.label}</Button>)}
        {!['cancelled', 'refunded', 'delivered'].includes(o.status) && (
          <Button variant="outline" className="text-red-700" disabled={busy} onClick={() => setStatus('cancelled')}>Cancelar pedido</Button>
        )}
      </div>
      {o.status === 'pending_payment' && <p className="text-sm text-neutral-500">Ao confirmar o pagamento, o estoque dos produtos é baixado automaticamente.</p>}
      <p className="text-xs text-neutral-400">Link do pedido para a cliente: <a className="underline" href={publicLink} target="_blank" rel="noreferrer">abrir</a></p>
    </div>
  )
}
