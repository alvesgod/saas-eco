import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { formatBRL } from '@/lib/money'
import { imageUrl } from '@/lib/images'
import { cn } from '@/lib/utils'
import {
  bannerHref, loadStorefront, normalizeSearch, whatsappLink,
  type PublicBanner, type PublicCategory, type PublicProduct, type PublicStore,
} from './data'
import { findPage, POLICY_SLUGS } from './policies'
import { CartProvider, useCart } from './cart'
import { CartPage, CheckoutPage, OrderPage } from './Checkout'

type Data = NonNullable<Awaited<ReturnType<typeof loadStorefront>>>

// Vitrine pública. Tema (cores, modelo) vem da lojista; dados vêm do banco com RLS
// (só loja ativa, produtos publicados e banners ativos aparecem para visitantes).

const SERIF = 'ui-serif, "Iowan Old Style", Georgia, "Times New Roman", serif'
const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/** Cada modelo muda a tipografia dos títulos, além das cores. */
function headingStyle(code?: string): CSSProperties {
  switch (code) {
    case 'elegance': return { fontFamily: SERIF, letterSpacing: '.01em' }
    case 'boutique': return { fontFamily: SERIF, fontStyle: 'italic' }
    case 'brilho': return { fontFamily: SERIF, fontWeight: 400, letterSpacing: '.06em', textTransform: 'uppercase' }
    case 'active': return { fontFamily: SANS, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em' }
    default: return { fontFamily: SANS, fontWeight: 600, letterSpacing: '-.01em' }
  }
}

export function Storefront({ slug }: { slug?: string }) {
  const params = useParams()
  const storeSlug = (slug ?? params.slug ?? '').toLowerCase()
  const base = slug ? '' : `/loja/${storeSlug}`
  const [data, setData] = useState<Data | null | undefined>(undefined)

  useEffect(() => { loadStorefront(storeSlug).then(setData).catch(() => setData(null)) }, [storeSlug])
  useEffect(() => { if (data) document.title = data.store.name }, [data])

  if (data === undefined) return <div className="flex min-h-dvh items-center justify-center text-neutral-400">Carregando…</div>
  if (data === null) return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-xl font-semibold">Loja não encontrada</h1>
      <p className="text-neutral-500">Confira o endereço ou fale com a loja.</p>
    </main>
  )

  const t = data.store.theme
  const style = {
    '--brand-primary': t.primary ?? '#111111', '--brand-secondary': t.secondary ?? '#ffffff',
    '--brand-accent': t.accent ?? t.primary ?? '#111111', '--brand-radius': t.radius ?? '0.5rem',
    '--heading-font': headingStyle(data.store.template?.code).fontFamily,
    '--card-aspect': data.store.template?.code === 'brilho' ? '1 / 1' : '3 / 4',
  } as CSSProperties
  const h = headingStyle(data.store.template?.code)

  return (
    <CartProvider storeId={data.store.id} products={data.products}>
    <div style={style} className="flex min-h-dvh flex-col bg-brand-bg text-neutral-900">
      {data.store.status !== 'active' && (
        <p className="bg-amber-100 p-2 text-center text-sm text-amber-900">Prévia: esta loja ainda não está no ar.</p>
      )}
      <AnnouncementBar store={data.store} />
      <StoreHeader data={data} base={base} h={h} />
      <div className="flex-1">
        <Routes>
          <Route index element={<Home data={data} base={base} h={h} />} />
          <Route path="p/:productSlug" element={<ProductPage data={data} base={base} h={h} />} />
          <Route path="pagina/:pageSlug" element={<StorePage data={data} base={base} h={h} />} />
          <Route path="sacola" element={<CartPage store={data.store} base={base} h={h} />} />
          <Route path="finalizar" element={<CheckoutPage store={data.store} base={base} h={h} />} />
          <Route path="pedido/:token" element={<OrderPage store={data.store} base={base} h={h} />} />
          <Route path="*" element={<Home data={data} base={base} h={h} />} />
        </Routes>
      </div>
      <StoreFooter data={data} base={base} h={h} />
      <FloatingWhatsApp store={data.store} />
    </div>
    </CartProvider>
  )
}

// ---------------------------------------------------------------- ícones
const Icon = {
  search: <path d="m21 21-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  truck: <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />,
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  insta: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" /></>,
  left: <path d="m15 6-6 6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  swap: <path d="M7 7h11l-3-3M17 17H6l3 3" />,
  bag: <path d="M6 8h12l-1 12H7L6 8Zm3 0V6a3 3 0 0 1 6 0v2" />,
}
function Svg({ i, className = 'size-5' }: { i: keyof typeof Icon; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>{Icon[i]}</svg>
}
function WaLogo({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="currentColor">
      <path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.6c-2 0-4-.5-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6Zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8 1 3.9.8.6-.1 1.9-.8 2.2-1.5s.3-1.3.2-1.5-.3-.2-.6-.4Z" />
    </svg>
  )
}

// ---------------------------------------------------------------- topo
function AnnouncementBar({ store }: { store: PublicStore }) {
  const { free_shipping_threshold_cents: free, whatsapp, instagram } = store.settings
  const msgs = [
    free ? `Frete grátis acima de ${formatBRL(free)}` : null,
    whatsapp ? 'Atendimento pelo WhatsApp' : null,
    instagram ? `Siga @${instagram} no Instagram` : null,
  ].filter(Boolean) as string[]
  const [i, setI] = useState(0)
  useEffect(() => {
    if (msgs.length < 2) return
    const id = setInterval(() => setI((x) => (x + 1) % msgs.length), 4000)
    return () => clearInterval(id)
  }, [msgs.length])
  if (!msgs.length) return null
  return <p className="bg-brand px-4 py-2 text-center text-xs font-medium uppercase tracking-wider text-brand-bg" aria-live="polite">{msgs[i % msgs.length]}</p>
}

function StoreHeader({ data, base, h }: { data: Data; base: string; h: CSSProperties }) {
  const { store, categories } = data
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => { setMenu(false); setSearch(false) }, [location.pathname, location.search])
  const home = base || '/'
  const go = (q: string) => { navigate(`${home}?${q}`); setTimeout(() => document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth' }), 50) }

  const logo = store.logo_path
    ? <img src={imageUrl(store.logo_path)} alt={store.name} className="h-10 w-auto max-w-[160px] object-contain md:h-12" />
    : <span className="text-xl text-brand md:text-2xl" style={h}>{store.name}</span>

  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-brand-bg/95 backdrop-blur">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-4 md:h-20">
        <div className="flex items-center gap-1">
          <button className="-ml-2 rounded-full p-2 md:hidden" onClick={() => setMenu(true)} aria-label="Abrir menu"><Svg i="menu" /></button>
          <nav className="hidden gap-6 text-sm md:flex" aria-label="Categorias">
            <Link to={home} className="hover:text-brand">Início</Link>
            {categories.slice(0, 4).map((c) => <button key={c.id} onClick={() => go(`c=${c.slug}`)} className="hover:text-brand">{c.name}</button>)}
          </nav>
        </div>
        <Link to={home} className="flex justify-center">{logo}</Link>
        <div className="flex items-center justify-end gap-1">
          <button className="rounded-full p-2" onClick={() => setSearch((s) => !s)} aria-label="Buscar"><Svg i="search" /></button>
          <CartButton base={base} />
          {store.settings.instagram && (
            <a className="hidden rounded-full p-2 md:block" href={`https://instagram.com/${store.settings.instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram"><Svg i="insta" /></a>
          )}
        </div>
      </div>
      {search && (
        <form className="mx-auto max-w-6xl px-4 pb-4" onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); go(`q=${encodeURIComponent(String(q ?? ''))}`) }}>
          <input name="q" autoFocus placeholder="O que você procura?" aria-label="Buscar produtos"
            className="h-12 w-full rounded-brand border border-black/15 bg-white px-4 text-base outline-none focus:border-brand" />
        </form>
      )}
      {menu && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/40" onClick={() => setMenu(false)} aria-label="Fechar menu" />
          <nav className="absolute inset-y-0 left-0 flex w-4/5 max-w-xs flex-col gap-1 bg-brand-bg p-5 shadow-xl">
            <button className="mb-4 self-end rounded-full p-2" onClick={() => setMenu(false)} aria-label="Fechar"><Svg i="close" /></button>
            <Link to={home} className="py-3 text-lg">Início</Link>
            <button className="py-3 text-left text-lg" onClick={() => go('')}>Todos os produtos</button>
            {categories.map((c) => <button key={c.id} className="py-3 text-left text-lg" onClick={() => go(`c=${c.slug}`)}>{c.name}</button>)}
            <div className="mt-auto flex flex-col gap-3 border-t border-black/10 pt-5 text-sm">
              {store.settings.whatsapp && <a href={whatsappLink(store.settings.whatsapp, `Olá, ${store.name}!`)} target="_blank" rel="noreferrer" className="flex items-center gap-2"><WaLogo className="size-5" /> Falar no WhatsApp</a>}
              {store.settings.instagram && <a href={`https://instagram.com/${store.settings.instagram}`} target="_blank" rel="noreferrer" className="flex items-center gap-2"><Svg i="insta" /> @{store.settings.instagram}</a>}
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}

// ---------------------------------------------------------------- vitrine
function Home({ data, base, h }: { data: Data; base: string; h: CSSProperties }) {
  const [sp, setSp] = useSearchParams()
  const catSlug = sp.get('c') ?? ''
  const q = sp.get('q') ?? ''
  const [sort, setSort] = useState<'pos' | 'asc' | 'desc'>('pos')
  const category = data.categories.find((c) => c.slug === catSlug)
  const featured = data.products.filter((p) => p.featured).slice(0, 8)
  const setParam = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }

  const list = useMemo(() => {
    const term = normalizeSearch(q)
    const l = data.products.filter((p) => (!category || p.category_id === category.id)
      && (!term || normalizeSearch(`${p.name} ${p.description ?? ''}`).includes(term)))
    if (sort === 'asc') return [...l].sort((a, b) => a.price_cents - b.price_cents)
    if (sort === 'desc') return [...l].sort((a, b) => b.price_cents - a.price_cents)
    return l
  }, [data.products, category, q, sort])

  const filtering = Boolean(q || category)
  const { hash } = useLocation()
  useEffect(() => { if (hash === '#produtos') setTimeout(() => document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth' }), 50) }, [hash])

  return (
    <main className="flex flex-col gap-14 pb-10 md:gap-20">
      {!filtering && (data.banners.length
        ? <BannerCarousel banners={data.banners} base={base} h={h} />
        : <FallbackHero data={data} h={h} />)}
      {!filtering && <Benefits store={data.store} />}
      {!filtering && data.categories.length > 1 && <CategoryCircles data={data} onPick={(s) => { setParam('c', s); document.getElementById('produtos')?.scrollIntoView({ behavior: 'smooth' }) }} h={h} />}
      {!filtering && featured.length > 0 && (
        <Shelf title="Destaques" h={h}>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-5">
            {featured.map((p) => <ProductCard key={p.id} p={p} base={base} />)}
          </div>
        </Shelf>
      )}
      {!filtering && data.products.length >= 12 && (
        <Shelf title="Novidades" h={h}>
          <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0">
            {[...data.products].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8).map((p) => (
              <div key={p.id} className="w-[44%] shrink-0 snap-start md:w-auto"><ProductCard p={p} base={base} /></div>
            ))}
          </div>
        </Shelf>
      )}
      <section id="produtos" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="text-2xl text-brand md:text-3xl" style={h}>{q ? `Resultados para "${q}"` : category?.name ?? 'Todos os produtos'}</h2>
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setParam('q', e.target.value)} placeholder="Buscar" aria-label="Buscar produtos"
              className="h-11 min-w-0 flex-1 rounded-brand border border-black/15 bg-white px-3 text-base md:w-56" />
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Ordenar"
              className="h-11 rounded-brand border border-black/15 bg-white px-2 text-sm">
              <option value="pos">Novidades</option>
              <option value="asc">Menor preço</option>
              <option value="desc">Maior preço</option>
            </select>
          </div>
        </div>
        {data.categories.length > 0 && <CategoryChips categories={data.categories} value={catSlug} onChange={(s) => setParam('c', s)} />}
        {data.products.length === 0
          ? <p className="py-16 text-center text-neutral-500">Em breve, novidades por aqui.</p>
          : list.length === 0
            ? <p className="py-16 text-center text-neutral-500">Nenhum produto encontrado.</p>
            : (
              <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-5">
                {list.map((p) => <ProductCard key={p.id} p={p} base={base} />)}
              </div>
            )}
      </section>
      {!filtering && data.store.settings.instagram && <InstagramBlock store={data.store} h={h} />}
    </main>
  )
}

function Shelf({ title, h, children }: { title: string; h: CSSProperties; children: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4">
      <h2 className="mb-6 text-center text-2xl text-brand md:text-3xl" style={h}>{title}</h2>
      {children}
    </section>
  )
}

function BannerCarousel({ banners, base, h }: { banners: PublicBanner[]; base: string; h: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const n = banners.length
  const goTo = (k: number) => { const el = ref.current; if (el) el.scrollTo({ left: el.clientWidth * ((k + n) % n), behavior: 'smooth' }) }
  useEffect(() => {
    if (n < 2) return
    const id = setInterval(() => { if (!document.hidden) goTo(i + 1) }, 6000)
    return () => clearInterval(id)
  }, [i, n]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="relative" aria-roledescription="carrossel" aria-label="Destaques da loja">
      <div ref={ref} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / el.clientWidth)) }}>
        {banners.map((b, k) => {
          const link = bannerHref(b.link_url, base)
          const body = (
            <div className="relative aspect-[4/5] w-full sm:aspect-[16/7]">
              <img src={imageUrl(b.image_path)} alt={b.title ?? ''} className="absolute inset-0 size-full object-cover" loading={k === 0 ? 'eager' : 'lazy'} />
              {(b.title || b.subtitle || b.button_label) && (
                <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/80 via-black/30 to-transparent sm:items-center sm:bg-gradient-to-r sm:from-black/55 sm:via-black/15">
                  <div className="mx-auto w-full max-w-6xl p-6 pb-12 text-white sm:p-10">
                    <div className="max-w-md">
                      {b.title && <h2 className="text-3xl leading-tight md:text-5xl" style={h}>{b.title}</h2>}
                      {b.subtitle && <p className="mt-3 text-base opacity-90 md:text-lg">{b.subtitle}</p>}
                      {b.button_label && link && <span className="mt-6 inline-flex h-12 items-center rounded-brand bg-white px-6 text-sm font-semibold uppercase tracking-wide text-neutral-900">{b.button_label}</span>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
          return (
            <div key={b.id} className="w-full shrink-0 snap-center" aria-label={`${k + 1} de ${n}`}>
              {link ? (link.external
                ? <a href={link.href} target="_blank" rel="noopener noreferrer">{body}</a>
                : <Link to={link.href}>{body}</Link>) : body}
            </div>
          )
        })}
      </div>
      {n > 1 && (
        <>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
            {banners.map((b, k) => <button key={b.id} onClick={() => goTo(k)} aria-label={`Banner ${k + 1}`} className={cn('h-2 rounded-full bg-white transition-all', k === i ? 'w-6' : 'w-2 opacity-60')} />)}
          </div>
          <button onClick={() => goTo(i - 1)} aria-label="Anterior" className="absolute left-4 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/80 p-2 md:block"><Svg i="left" /></button>
          <button onClick={() => goTo(i + 1)} aria-label="Próximo" className="absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/80 p-2 md:block"><Svg i="right" /></button>
        </>
      )}
    </section>
  )
}

/** Sem banner cadastrado: capa automática com as cores e fotos da própria loja (nunca fica vazia). */
function FallbackHero({ data, h }: { data: Data; h: CSSProperties }) {
  const covers = data.products.map((p) => p.product_images[0]).filter(Boolean).slice(0, 3)
  const tagline = data.store.settings.tagline
  return (
    <section className="bg-brand text-brand-bg">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-2 md:py-16">
        <div>
          <h1 className="text-4xl leading-tight md:text-6xl" style={h}>{data.store.name}</h1>
          {tagline && <p className="mt-4 max-w-md text-lg opacity-90">{tagline}</p>}
          <a href="#produtos" className="mt-8 inline-flex h-12 items-center rounded-brand bg-brand-bg px-7 text-sm font-semibold uppercase tracking-wide text-brand">Ver coleção</a>
        </div>
        {covers.length > 0 && (
          <div className={cn('grid gap-3', covers.length === 1 ? 'grid-cols-1 md:mx-auto md:w-2/3' : covers.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
            {covers.map((c, k) => (
              <img key={c.path} src={imageUrl(c.path)} alt="" className={cn('aspect-[var(--card-aspect)] w-full rounded-brand object-cover shadow-lg', covers.length === 3 && k === 1 && 'md:-translate-y-6')} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function Benefits({ store }: { store: PublicStore }) {
  const { free_shipping_threshold_cents: free, whatsapp, instagram } = store.settings
  const items = [
    free ? { i: 'truck' as const, t: 'Frete grátis', d: `Em compras acima de ${formatBRL(free)}` } : null,
    whatsapp ? { i: 'chat' as const, t: 'Atendimento personalizado', d: 'Tire suas dúvidas pelo WhatsApp' } : null,
    { i: 'swap' as const, t: 'Compra segura', d: '7 dias para desistir da compra' },
    instagram ? { i: 'insta' as const, t: 'Novidades no Instagram', d: `@${instagram}` } : null,
  ].filter(Boolean).slice(0, 4) as { i: 'truck' | 'chat' | 'insta' | 'swap'; t: string; d: string }[]
  if (!items.length) return null
  return (
    <section className="mx-auto w-full max-w-6xl px-4">
      <ul className={cn('grid gap-4 rounded-brand border border-black/10 bg-white/60 p-5', items.length === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : items.length === 3 ? 'md:grid-cols-3' : items.length === 2 ? 'md:grid-cols-2' : '')}>
        {items.map((x) => (
          <li key={x.t} className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-bg"><Svg i={x.i} /></span>
            <span><strong className="block text-sm">{x.t}</strong><span className="text-sm text-neutral-600">{x.d}</span></span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CategoryCircles({ data, onPick, h }: { data: Data; onPick: (slug: string) => void; h: CSSProperties }) {
  const cover = (c: PublicCategory) => data.products.find((p) => p.category_id === c.id && p.product_images[0])?.product_images[0]
  return (
    <section className="mx-auto w-full max-w-6xl px-4">
      <h2 className="mb-6 text-center text-2xl text-brand md:text-3xl" style={h}>Categorias</h2>
      <div className="-mx-4 flex gap-5 overflow-x-auto px-4 pb-2 md:justify-center md:gap-8">
        {data.categories.map((c) => {
          const img = cover(c)
          return (
            <button key={c.id} onClick={() => onPick(c.slug)} className="group flex w-20 shrink-0 flex-col items-center gap-2 md:w-28">
              <span className="block size-20 overflow-hidden rounded-full bg-black/5 ring-2 ring-brand-accent ring-offset-2 ring-offset-[var(--brand-secondary)] md:size-28">
                {img && <img src={imageUrl(img.path)} alt="" className="size-full object-cover transition group-hover:scale-105" loading="lazy" />}
              </span>
              <span className="text-center text-sm leading-tight">{c.name}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function CategoryChips({ categories, value, onChange }: { categories: PublicCategory[]; value: string; onChange: (slug: string) => void }) {
  const all = [{ id: '', name: 'Todos', slug: '' }, ...categories]
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Categorias">
      {all.map((c) => (
        <button key={c.id} role="tab" aria-selected={value === c.slug} onClick={() => onChange(c.slug)}
          className={cn('whitespace-nowrap rounded-full border px-4 py-1.5 text-sm',
            value === c.slug ? 'border-brand bg-brand text-brand-bg' : 'border-black/15 bg-white')}>{c.name}</button>
      ))}
    </div>
  )
}

function ProductCard({ p, base }: { p: PublicProduct; base: string }) {
  const [cover, hover] = p.product_images
  const soldOut = p.product_variants.every((v) => v.stock <= 0)
  const off = p.compare_at_price_cents && p.compare_at_price_cents > p.price_cents
    ? Math.round((1 - p.price_cents / p.compare_at_price_cents) * 100) : 0
  const colors = p.product_variants.filter((v, k, a) => v.color_hex && a.findIndex((x) => x.color_hex === v.color_hex) === k)
  return (
    <Link to={`${base}/p/${p.slug}`} className="group flex flex-col gap-2">
      <span className="relative aspect-[var(--card-aspect)] overflow-hidden rounded-brand bg-black/5">
        {cover && <img src={imageUrl(cover.path)} alt={cover.alt ?? p.name} loading="lazy" className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.03]" />}
        {hover && <img src={imageUrl(hover.path)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition duration-500 md:group-hover:opacity-100" />}
        {soldOut
          ? <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium">Esgotado</span>
          : off > 0 && <span className="absolute left-2 top-2 rounded-full bg-brand-accent px-2.5 py-0.5 text-xs font-semibold text-white">-{off}%</span>}
      </span>
      {colors.length > 1 && (
        <span className="flex gap-1" aria-label={`${colors.length} cores`}>
          {colors.slice(0, 5).map((v) => <span key={v.id} className="size-3 rounded-full border border-black/10" style={{ background: v.color_hex! }} />)}
        </span>
      )}
      <span className="text-sm leading-snug">{p.name}</span>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold text-brand">{formatBRL(p.price_cents)}</span>
        {off > 0 && <span className="text-xs text-neutral-400 line-through">{formatBRL(p.compare_at_price_cents!)}</span>}
      </span>
    </Link>
  )
}

function InstagramBlock({ store, h }: { store: PublicStore; h: CSSProperties }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4">
      <div className="flex flex-col items-center gap-4 rounded-brand bg-brand px-6 py-12 text-center text-brand-bg">
        <Svg i="insta" className="size-8" />
        <h2 className="text-2xl md:text-3xl" style={h}>Acompanhe as novidades</h2>
        <p className="max-w-md opacity-90">Lançamentos, provadores e promoções primeiro no nosso Instagram.</p>
        <a href={`https://instagram.com/${store.settings.instagram}`} target="_blank" rel="noreferrer"
          className="mt-2 inline-flex h-12 items-center rounded-brand bg-brand-bg px-7 text-sm font-semibold text-brand">Seguir @{store.settings.instagram}</a>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- rodapé
function StoreFooter({ data, base, h }: { data: Data; base: string; h: CSSProperties }) {
  const { store, categories } = data
  const { whatsapp, instagram, tagline, legal } = store.settings
  const about = data.pages.find((p) => p.kind === 'about')
  return (
    <footer className="mt-8 border-t border-black/10 bg-white/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
        <div>
          <p className="text-xl text-brand" style={h}>{store.name}</p>
          {tagline && <p className="mt-2 text-sm text-neutral-600">{tagline}</p>}
        </div>
        {categories.length > 0 && (
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider">Categorias</p>
            <ul className="flex flex-col gap-2 text-sm text-neutral-600">
              {categories.map((c) => <li key={c.id}><Link to={`${base || '/'}?c=${c.slug}`}>{c.name}</Link></li>)}
            </ul>
          </div>
        )}
        {(whatsapp || instagram) && (
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider">Atendimento</p>
            <ul className="flex flex-col gap-2 text-sm text-neutral-600">
              {whatsapp && <li><a className="flex items-center gap-2" href={whatsappLink(whatsapp, `Olá, ${store.name}!`)} target="_blank" rel="noreferrer"><WaLogo className="size-4" /> WhatsApp</a></li>}
              {instagram && <li><a className="flex items-center gap-2" href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer"><Svg i="insta" className="size-4" /> @{instagram}</a></li>}
            </ul>
          </div>
        )}
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider">Ajuda</p>
          <ul className="flex flex-col gap-2 text-sm text-neutral-600">
            <li><Link to={`${base}/pagina/${POLICY_SLUGS.returns}`}>Trocas e devoluções</Link></li>
            <li><Link to={`${base}/pagina/${POLICY_SLUGS.shipping}`}>Entrega</Link></li>
            {about && <li><Link to={`${base}/pagina/${about.slug}`}>{about.title}</Link></li>}
            {data.pages.filter((p) => p.kind === 'custom').map((p) => <li key={p.slug}><Link to={`${base}/pagina/${p.slug}`}>{p.title}</Link></li>)}
          </ul>
        </div>
      </div>
      {(legal?.name || legal?.document) && (
        <p className="mx-auto max-w-6xl px-4 pb-4 text-xs text-neutral-500">
          {[legal.name, legal.document ? (legal.document.replace(/\D/g, '').length > 11 ? `CNPJ ${legal.document}` : `CPF ${legal.document}`) : null, legal.address, legal.email].filter(Boolean).join(' · ')}
        </p>
      )}
      <p className="border-t border-black/5 px-4 py-5 text-center text-xs text-neutral-400">
        © {new Date().getFullYear()} {store.name} · Loja criada com <a href="/" className="underline">LojaFácil</a>
      </p>
    </footer>
  )
}

function CartButton({ base }: { base: string }) {
  const { count } = useCart()
  return (
    <Link to={`${base}/sacola`} className="relative rounded-full p-2" aria-label={`Sacola, ${count} ${count === 1 ? 'item' : 'itens'}`}>
      <Svg i="bag" />
      {count > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold text-brand-bg">{count}</span>}
    </Link>
  )
}

function FloatingWhatsApp({ store }: { store: PublicStore }) {
  const location = useLocation()
  if (!store.settings.whatsapp || /\/(p|sacola|finalizar|pedido)(\/|$)/.test(location.pathname)) return null
  return (
    <a href={whatsappLink(store.settings.whatsapp, `Olá, ${store.name}! Vim pela loja on-line.`)} target="_blank" rel="noreferrer"
      aria-label="Falar no WhatsApp" className="fixed bottom-5 right-5 z-20 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105">
      <WaLogo className="size-8" />
    </a>
  )
}

// ---------------------------------------------------------------- produto
function ProductPage({ data, base, h }: { data: Data; base: string; h: CSSProperties }) {
  const { productSlug } = useParams()
  const p = data.products.find((x) => x.slug === productSlug)
  const [imgIdx, setImgIdx] = useState(0)
  const [variantId, setVariantId] = useState<string>('')
  const [added, setAdded] = useState(false)
  const cart = useCart()
  useEffect(() => { setAdded(false) }, [variantId])
  useEffect(() => {
    if (!p) return
    document.title = `${p.name} · ${data.store.name}`
    setVariantId((p.product_variants.find((v) => v.stock > 0) ?? p.product_variants[0])?.id ?? '')
    setImgIdx(0)
    window.scrollTo(0, 0)
  }, [p, data.store.name])

  if (!p) return <p className="p-10 text-center text-neutral-500">Produto não encontrado. <Link className="underline" to={base || '/'}>Ver todos</Link></p>
  const variant = p.product_variants.find((v) => v.id === variantId)
  const price = variant?.price_cents ?? p.price_cents
  const inStock = (variant?.stock ?? 0) > 0
  const label = variant ? [variant.color, variant.size !== 'Único' ? variant.size : null].filter(Boolean).join(' / ') : ''
  const wa = data.store.settings.whatsapp
  const message = `Olá! Quero comprar:\n• ${p.name}${label ? ` (${label})` : ''}\n• ${formatBRL(price)}\n${window.location.href}`
  const images = p.product_images
  const cat = data.categories.find((c) => c.id === p.category_id)
  const related = data.products.filter((x) => x.id !== p.id && (!p.category_id || x.category_id === p.category_id)).slice(0, 4)
  const off = p.compare_at_price_cents && p.compare_at_price_cents > price ? Math.round((1 - price / p.compare_at_price_cents) * 100) : 0
  const free = data.store.settings.free_shipping_threshold_cents

  const buy = (
    <button type="button" disabled={!inStock || !variant} onClick={() => { cart.add(variant!.id); setAdded(true) }}
      className="flex h-13 w-full items-center justify-center gap-2 rounded-brand bg-brand py-3.5 font-semibold text-brand-bg disabled:opacity-40">
      <Svg i="bag" /> {inStock ? 'Adicionar à sacola' : 'Esgotado'}
    </button>
  )
  const action = added ? (
    <div className="flex gap-2" role="status">
      <button type="button" onClick={() => setAdded(false)} className="h-13 flex-1 rounded-brand border border-brand py-3.5 text-sm font-semibold text-brand">Continuar comprando</button>
      <Link to={`${base}/sacola`} className="flex h-13 flex-1 items-center justify-center rounded-brand bg-brand py-3.5 text-sm font-semibold text-brand-bg">Ver sacola ({cart.count})</Link>
    </div>
  ) : buy
  const ask = wa ? (
    <a href={whatsappLink(wa, message)} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 text-sm underline">
      <WaLogo className="size-4" /> Dúvidas? Fale com a loja no WhatsApp
    </a>
  ) : null

  return (
    <main className="pb-28 md:pb-10">
      <nav className="mx-auto max-w-6xl px-4 py-4 text-sm text-neutral-500" aria-label="Você está em">
        <Link to={base || '/'}>Início</Link>
        {cat && <> / <Link to={`${base || '/'}?c=${cat.slug}`}>{cat.name}</Link></>}
        <span className="hidden sm:inline"> / {p.name}</span>
      </nav>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2 md:gap-12">
        <section className="flex flex-col gap-3">
          <div className="relative aspect-[var(--card-aspect)] overflow-hidden rounded-brand bg-black/5">
            {images[imgIdx] && <img src={imageUrl(images[imgIdx].path)} alt={images[imgIdx].alt ?? p.name} className="size-full object-cover" />}
            {off > 0 && <span className="absolute left-3 top-3 rounded-full bg-brand-accent px-3 py-1 text-sm font-semibold text-white">-{off}%</span>}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {images.map((im, i) => (
                <button key={im.path} onClick={() => setImgIdx(i)} aria-label={`Foto ${i + 1}`}
                  className={cn('aspect-[var(--card-aspect)] w-16 shrink-0 overflow-hidden rounded-md border-2 md:w-20', i === imgIdx ? 'border-brand' : 'border-transparent')}>
                  <img src={imageUrl(im.path)} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="flex flex-col gap-5 md:sticky md:top-28 md:self-start">
          <h1 className="text-2xl leading-tight md:text-4xl" style={h}>{p.name}</h1>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-semibold text-brand">{formatBRL(price)}</span>
            {off > 0 && <span className="text-neutral-400 line-through">{formatBRL(p.compare_at_price_cents!)}</span>}
          </div>
          {p.product_variants.some((v) => v.color) && (
            <div className="flex flex-col gap-2">
              <p className="text-sm">Cor: <strong>{variant?.color ?? '—'}</strong>{variant?.size && variant.size !== 'Único' ? ` · Tamanho ${variant.size}` : ''}</p>
              <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Cores">
                {p.product_variants.map((v) => (
                  <button key={v.id} role="radio" aria-checked={v.id === variantId} onClick={() => setVariantId(v.id)}
                    aria-label={`${v.color ?? ''} ${v.size !== 'Único' ? v.size : ''}${v.stock <= 0 ? ' (esgotado)' : ''}`.trim()}
                    className={cn('relative size-10 rounded-full border-2', v.id === variantId ? 'border-brand ring-2 ring-brand ring-offset-2' : 'border-black/10',
                      v.stock <= 0 && 'opacity-40')}
                    style={{ background: v.color_hex ?? '#ddd' }} />
                ))}
              </div>
            </div>
          )}
          <p className={cn('text-sm', inStock ? 'text-emerald-700' : 'text-red-700')}>
            {inStock ? (variant!.stock === 1 ? 'Última unidade' : variant!.stock <= 3 ? `Últimas ${variant!.stock} unidades` : 'Em estoque') : 'Esgotado nesta opção'}
          </p>
          <div className="hidden flex-col gap-3 md:flex">{action}{ask}</div>
          <div className="md:hidden">{ask}</div>
          {free && (
            <p className="flex items-center gap-2 rounded-brand bg-white/70 p-3 text-sm text-neutral-700"><Svg i="truck" /> Frete grátis em compras acima de {formatBRL(free)}</p>
          )}
          <div className="divide-y divide-black/10 border-y border-black/10">
            {p.description && <Accordion title="Descrição" open><div className="whitespace-pre-line leading-relaxed text-neutral-700">{p.description}</div></Accordion>}
            <Accordion title="Entrega e pagamento">
              <ul className="flex flex-col gap-1 text-neutral-700">
                <li>Pagamento: Pix ou cartão, combinado com a loja ao confirmar o pedido.</li>
                <li>{data.store.settings.shipping?.delivery_fee_cents != null ? `Frete: ${formatBRL(data.store.settings.shipping.delivery_fee_cents)}` : 'Frete: combinado pelo WhatsApp'}{free ? ` · grátis acima de ${formatBRL(free)}` : ''}.</li>
                {data.store.settings.shipping?.pickup_enabled && <li>Retirada disponível.</li>}
              </ul>
              <Link to={`${base}/pagina/${POLICY_SLUGS.shipping}`} className="mt-2 inline-block underline">Ver política de entrega</Link>
            </Accordion>
            <Accordion title="Trocas e devoluções">
              <p className="text-neutral-700">Você tem 7 dias após o recebimento para desistir da compra, e até 90 dias para reclamar de defeito.</p>
              <Link to={`${base}/pagina/${POLICY_SLUGS.returns}`} className="mt-2 inline-block underline">Ver política completa</Link>
            </Accordion>
          </div>
        </section>
      </div>
      {related.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl px-4">
          <h2 className="mb-6 text-center text-2xl text-brand" style={h}>Você também pode gostar</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-5">
            {related.map((r) => <ProductCard key={r.id} p={r} base={base} />)}
          </div>
        </section>
      )}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-black/10 bg-brand-bg/95 p-3 backdrop-blur md:hidden">{action}</div>
    </main>
  )
}

function Accordion({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="group py-4" open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold uppercase tracking-wider">
        {title}<span className="text-lg transition group-open:rotate-45" aria-hidden>+</span>
      </summary>
      <div className="pt-3 text-sm">{children}</div>
    </details>
  )
}

function StorePage({ data, base, h }: { data: Data; base: string; h: CSSProperties }) {
  const { pageSlug } = useParams()
  const page = findPage(pageSlug ?? '', data.pages, data.store)
  useEffect(() => { window.scrollTo(0, 0); if (page) document.title = `${page.title} · ${data.store.name}` }, [page, data.store.name])
  if (!page) return <p className="p-10 text-center text-neutral-500">Página não encontrada. <Link className="underline" to={base || '/'}>Voltar</Link></p>
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-3xl text-brand" style={h}>{page.title}</h1>
      <div className="whitespace-pre-line leading-relaxed text-neutral-700">{page.content}</div>
    </main>
  )
}
