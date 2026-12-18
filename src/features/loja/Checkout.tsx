import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { formatBRL } from '@/lib/money'
import { imageUrl } from '@/lib/images'
import { friendlyError } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { whatsappLink, type PublicStore } from './data'
import { lineLabel, MAX_QTY, useCart } from './cart'

type Props = { store: PublicStore; base: string; h: CSSProperties }

function Page({ title, h, children }: { title: string; h: CSSProperties; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 pb-16">
      <h1 className="mb-6 text-2xl text-brand md:text-3xl" style={h}>{title}</h1>
      {children}
    </main>
  )
}

const input = 'h-12 w-full rounded-brand border border-black/15 bg-white px-3 text-base outline-none focus:border-brand'
const primary = 'flex h-13 w-full items-center justify-center gap-2 rounded-brand bg-brand py-3.5 font-semibold text-brand-bg disabled:opacity-50'

/** Frete previsto (o valor final é sempre calculado no servidor). */
export function shippingQuote(store: PublicStore, subtotal: number) {
  const free = store.settings.free_shipping_threshold_cents
  const fee = store.settings.shipping?.delivery_fee_cents
  if (free && subtotal >= free) return { cents: 0, text: 'Grátis' }
  if (fee == null) return { cents: 0, text: 'A combinar' }
  return { cents: fee, text: formatBRL(fee) }
}

// ---------------------------------------------------------------- sacola
export function CartPage({ store, base, h }: Props) {
  const cart = useCart()
  const free = store.settings.free_shipping_threshold_cents
  const home = base || '/'
  if (!cart.lines.length) return (
    <Page title="Sua sacola" h={h}>
      <p className="text-neutral-600">Sua sacola está vazia.</p>
      <Link to={home} className={cn(primary, 'mt-6')}>Ver produtos</Link>
    </Page>
  )
  const missing = free ? free - cart.subtotal : 0
  return (
    <Page title="Sua sacola" h={h}>
      {free ? (
        <div className="mb-6 rounded-brand bg-white/70 p-4 text-sm">
          {missing > 0 ? <>Faltam <strong>{formatBRL(missing)}</strong> para o frete grátis.</> : <strong>Você ganhou frete grátis! 🎉</strong>}
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-brand" style={{ width: `${Math.min(100, (cart.subtotal / free) * 100)}%` }} /></div>
        </div>
      ) : null}
      <ul className="flex flex-col divide-y divide-black/10">
        {cart.lines.map((l) => (
          <li key={l.variant.id} className="flex gap-4 py-4">
            <Link to={`${base}/p/${l.product.slug}`} className="aspect-[var(--card-aspect)] w-20 shrink-0 overflow-hidden rounded-brand bg-black/5">
              {l.product.product_images[0] && <img src={imageUrl(l.product.product_images[0].path)} alt="" className="size-full object-cover" />}
            </Link>
            <div className="flex flex-1 flex-col gap-1">
              <p className="font-medium leading-snug">{l.product.name}</p>
              {lineLabel(l.variant) && <p className="text-sm text-neutral-500">{lineLabel(l.variant)}</p>}
              <p className="font-semibold text-brand">{formatBRL(l.price)}</p>
              <div className="mt-1 flex items-center gap-3">
                <div className="flex items-center rounded-full border border-black/15 bg-white">
                  <button className="size-9 text-lg" onClick={() => cart.setQty(l.variant.id, l.qty - 1)} aria-label={`Diminuir ${l.product.name}`}>−</button>
                  <span className="w-6 text-center text-sm" aria-live="polite">{l.qty}</span>
                  <button className="size-9 text-lg disabled:opacity-30" disabled={l.qty >= Math.min(l.variant.stock, MAX_QTY)}
                    onClick={() => cart.setQty(l.variant.id, l.qty + 1)} aria-label={`Aumentar ${l.product.name}`}>+</button>
                </div>
                <button className="text-sm text-neutral-500 underline" onClick={() => cart.setQty(l.variant.id, 0)}>Remover</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-between border-t border-black/10 pt-4 text-lg">
        <span>Subtotal</span><strong>{formatBRL(cart.subtotal)}</strong>
      </div>
      <Link to={`${base}/finalizar`} className={cn(primary, 'mt-6')}>Finalizar pedido</Link>
      <Link to={home} className="mt-4 block text-center text-sm underline">Continuar comprando</Link>
    </Page>
  )
}

// ---------------------------------------------------------------- finalizar
type Form = { name: string; phone: string; email: string; method: 'pickup' | 'delivery'; cep: string; street: string; number: string
  complement: string; district: string; city: string; uf: string; notes: string }
const SAVED = 'lf_cliente'

export function CheckoutPage({ store, base, h }: Props) {
  const cart = useCart()
  const navigate = useNavigate()
  const pickup = Boolean(store.settings.shipping?.pickup_enabled)
  const [f, setF] = useState<Form>(() => {
    let saved: Partial<Form> = {}
    try { saved = JSON.parse(localStorage.getItem(SAVED) ?? '{}') } catch { /* nada */ }
    return { name: '', phone: '', email: '', cep: '', street: '', number: '', complement: '', district: '', city: '', uf: '', notes: '', ...saved, method: 'delivery' }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  // Preenche o endereço pelo CEP (ViaCEP). Se falhar, a cliente digita.
  useEffect(() => {
    const cep = f.cep.replace(/\D/g, '')
    if (cep.length !== 8) return
    const ctl = new AbortController()
    fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: ctl.signal }).then((r) => r.json()).then((d) => {
      if (d && !d.erro) setF((x) => ({ ...x, street: x.street || d.logradouro || '', district: x.district || d.bairro || '', city: d.localidade || x.city, uf: d.uf || x.uf }))
    }).catch(() => {})
    return () => ctl.abort()
  }, [f.cep])

  if (!cart.lines.length) return <CartPage store={store} base={base} h={h} />
  const ship = f.method === 'delivery' ? shippingQuote(store, cart.subtotal) : { cents: 0, text: 'Sem custo' }

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    if (f.name.trim().length < 2) return setError('Informe seu nome.')
    const phone = f.phone.replace(/\D/g, '')
    if (phone.length < 10 || phone.length > 13) return setError('Informe seu WhatsApp com DDD.')
    if (f.method === 'delivery' && (f.cep.replace(/\D/g, '').length !== 8 || !f.street.trim() || !f.number.trim() || !f.city.trim() || f.uf.trim().length !== 2))
      return setError('Preencha o endereço de entrega (CEP, rua, número, cidade e UF).')
    setBusy(true)
    const { data, error } = await supabase.rpc('place_order', {
      p_store_slug: store.slug,
      p_items: cart.lines.map((l) => ({ variant_id: l.variant.id, quantity: l.qty })),
      p_customer: { name: f.name.trim(), phone, email: f.email.trim() || null },
      p_delivery: f.method === 'pickup' ? { method: 'pickup' } : {
        method: 'delivery', address: { cep: f.cep, street: f.street, number: f.number, complement: f.complement, district: f.district, city: f.city, uf: f.uf.toUpperCase() },
      },
      p_notes: f.notes.trim() || undefined,
    })
    if (error) { setBusy(false); return setError(friendlyError(error)) }
    try { const { notes: _n, method: _m, ...keep } = f; localStorage.setItem(SAVED, JSON.stringify(keep)) } catch { /* nada */ }
    cart.clear()
    navigate(`${base}/pedido/${(data as { token: string }).token}?novo=1`, { replace: true })
  }

  return (
    <Page title="Finalizar pedido" h={h}>
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">Seus dados</legend>
          <label className="flex flex-col gap-1 text-sm">Nome<input className={input} value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} /></label>
          <label className="flex flex-col gap-1 text-sm">WhatsApp com DDD<input className={input} value={f.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder="(61) 99999-9999" /></label>
          <label className="flex flex-col gap-1 text-sm">E-mail (opcional)<input className={input} value={f.email} onChange={set('email')} type="email" autoComplete="email" /></label>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">Entrega</legend>
          <label className={cn('flex cursor-pointer items-start gap-3 rounded-brand border bg-white p-4', f.method === 'delivery' ? 'border-brand' : 'border-black/15')}>
            <input type="radio" name="method" className="mt-1 accent-[var(--brand-primary)]" checked={f.method === 'delivery'} onChange={() => setF((x) => ({ ...x, method: 'delivery' }))} />
            <span className="flex-1"><strong className="block">Receber em casa</strong>
              <span className="text-sm text-neutral-600">Frete: {shippingQuote(store, cart.subtotal).text}{store.settings.shipping?.delivery_note ? ` · ${store.settings.shipping.delivery_note}` : ''}</span></span>
          </label>
          {pickup && (
            <label className={cn('flex cursor-pointer items-start gap-3 rounded-brand border bg-white p-4', f.method === 'pickup' ? 'border-brand' : 'border-black/15')}>
              <input type="radio" name="method" className="mt-1 accent-[var(--brand-primary)]" checked={f.method === 'pickup'} onChange={() => setF((x) => ({ ...x, method: 'pickup' }))} />
              <span className="flex-1"><strong className="block">Retirar com a loja</strong>
                <span className="text-sm text-neutral-600">{store.settings.shipping?.pickup_address || 'Combine o local pelo WhatsApp'}</span></span>
            </label>
          )}
          {f.method === 'delivery' && (
            <div className="grid grid-cols-6 gap-3">
              <label className="col-span-3 flex flex-col gap-1 text-sm">CEP<input className={input} value={f.cep} onChange={set('cep')} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" /></label>
              <div className="col-span-3" />
              <label className="col-span-6 flex flex-col gap-1 text-sm">Rua<input className={input} value={f.street} onChange={set('street')} autoComplete="address-line1" /></label>
              <label className="col-span-2 flex flex-col gap-1 text-sm">Número<input className={input} value={f.number} onChange={set('number')} /></label>
              <label className="col-span-4 flex flex-col gap-1 text-sm">Complemento<input className={input} value={f.complement} onChange={set('complement')} autoComplete="address-line2" /></label>
              <label className="col-span-6 flex flex-col gap-1 text-sm">Bairro<input className={input} value={f.district} onChange={set('district')} /></label>
              <label className="col-span-4 flex flex-col gap-1 text-sm">Cidade<input className={input} value={f.city} onChange={set('city')} autoComplete="address-level2" /></label>
              <label className="col-span-2 flex flex-col gap-1 text-sm">UF<input className={input} value={f.uf} onChange={set('uf')} maxLength={2} autoComplete="address-level1" /></label>
            </div>
          )}
        </fieldset>

        <label className="flex flex-col gap-1 text-sm">Observação (opcional)
          <textarea className="min-h-20 rounded-brand border border-black/15 bg-white p-3 text-base" value={f.notes} onChange={set('notes')} maxLength={500} />
        </label>

        <div className="rounded-brand bg-white/70 p-4 text-sm">
          {cart.lines.map((l) => (
            <p key={l.variant.id} className="flex justify-between gap-3 py-1"><span>{l.qty}× {l.product.name}{lineLabel(l.variant) ? ` (${lineLabel(l.variant)})` : ''}</span><span>{formatBRL(l.qty * l.price)}</span></p>
          ))}
          <p className="mt-2 flex justify-between border-t border-black/10 pt-2"><span>Frete</span><span>{ship.text}</span></p>
          <p className="mt-2 flex justify-between text-lg font-semibold"><span>Total</span><span>{formatBRL(cart.subtotal + ship.cents)}</span></p>
        </div>

        <p className="text-sm text-neutral-600">Depois de enviar, você combina o pagamento (Pix ou cartão) direto com a loja pelo WhatsApp.</p>
        <p className="text-xs text-neutral-500">
          Seus dados são usados por {store.name} somente para processar e entregar este pedido. Você tem 7 dias após o recebimento para desistir da compra
          (<Link to={`${base}/pagina/trocas-e-devolucoes`} className="underline">trocas e devoluções</Link>). Plataforma: <a href="/privacidade" target="_blank" className="underline">política de privacidade</a>.
        </p>
        {error && <p role="alert" className="rounded-brand bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <button type="submit" className={primary} disabled={busy}>{busy ? 'Enviando…' : 'Enviar pedido'}</button>
      </form>
    </Page>
  )
}

// ---------------------------------------------------------------- pedido feito
type PublicOrder = {
  number: number; status: string; created_at: string; subtotal_cents: number; shipping_cents: number; total_cents: number
  shipping_method: { method: string; to_combine?: boolean; free?: boolean } | null
  shipping_address: Record<string, string | null> | null; notes: string | null; customer_name: string
  items: { name: string; label: string | null; unit_price_cents: number; quantity: number; total_cents: number }[]
}
export const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Aguardando confirmação', paid: 'Pagamento confirmado', preparing: 'Em preparação',
  shipped: 'Enviado', delivered: 'Entregue', cancelled: 'Cancelado', refunded: 'Reembolsado',
}

export function OrderPage({ store, base, h }: Props) {
  const { token } = useParams()
  const [order, setOrder] = useState<PublicOrder | null | undefined>(undefined)
  useEffect(() => {
    if (!token || !/^[0-9a-f-]{36}$/i.test(token)) { setOrder(null); return }
    supabase.rpc('get_public_order', { p_token: token }).then(({ data }) => setOrder((data as PublicOrder | null) ?? null))
  }, [token])

  if (order === undefined) return <p className="p-10 text-center text-neutral-500">Carregando…</p>
  if (order === null) return <Page title="Pedido não encontrado" h={h}><Link to={base || '/'} className="underline">Voltar à loja</Link></Page>

  const isNew = new URLSearchParams(window.location.search).has('novo')
  const sm = order.shipping_method
  const shipText = sm?.method === 'pickup' ? 'Retirada com a loja' : sm?.free ? 'Frete grátis' : sm?.to_combine ? 'Frete a combinar' : formatBRL(order.shipping_cents)
  const a = order.shipping_address
  const link = `${window.location.origin}${base}/pedido/${token}`
  const msg = [
    `Olá! Acabei de fazer o pedido *#${order.number}* na loja on-line:`,
    ...order.items.map((i) => `• ${i.quantity}× ${i.name}${i.label ? ` (${i.label})` : ''} — ${formatBRL(i.total_cents)}`),
    `Entrega: ${shipText}`,
    `*Total: ${formatBRL(order.total_cents)}*${sm?.to_combine ? ' + frete' : ''}`,
    `Nome: ${order.customer_name}`,
    `Pedido: ${link}`,
  ].join('\n')
  const wa = store.settings.whatsapp

  return (
    <Page title={isNew ? 'Pedido recebido!' : `Pedido #${order.number}`} h={h}>
      {isNew && <p className="mb-4 text-lg">Seu pedido <strong>#{order.number}</strong> foi registrado. Agora envie pelo WhatsApp para a loja confirmar e combinar o pagamento.</p>}
      {wa && (
        <a href={whatsappLink(wa, msg)} target="_blank" rel="noreferrer" className={cn(primary, 'mb-6 bg-[#25D366] text-white')}>
          Enviar pedido pelo WhatsApp
        </a>
      )}
      <div className="rounded-brand bg-white/70 p-4 text-sm">
        <p className="mb-3 flex justify-between"><span>Situação</span><strong>{STATUS_LABEL[order.status] ?? order.status}</strong></p>
        {order.items.map((i) => (
          <p key={`${i.name}${i.label}`} className="flex justify-between gap-3 py-1"><span>{i.quantity}× {i.name}{i.label ? ` (${i.label})` : ''}</span><span>{formatBRL(i.total_cents)}</span></p>
        ))}
        <p className="mt-2 flex justify-between border-t border-black/10 pt-2"><span>Entrega</span><span>{shipText}</span></p>
        <p className="mt-2 flex justify-between text-lg font-semibold"><span>Total</span><span>{formatBRL(order.total_cents)}</span></p>
        {a && <p className="mt-3 text-neutral-600">{a.street}, {a.number}{a.complement ? ` — ${a.complement}` : ''}{a.district ? `, ${a.district}` : ''} · {a.city}/{a.uf} · CEP {a.cep}</p>}
      </div>
      <p className="mt-4 text-sm text-neutral-500">Guarde este link para acompanhar o pedido.</p>
      <Link to={base || '/'} className="mt-6 block text-center underline">Voltar à loja</Link>
    </Page>
  )
}
