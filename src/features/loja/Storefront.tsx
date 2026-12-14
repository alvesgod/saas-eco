import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import { formatBRL } from '@/lib/money'
import { imageUrl } from '@/lib/images'
import { cn } from '@/lib/utils'
import { loadStorefront, normalizeSearch, whatsappLink, type PublicCategory, type PublicProduct, type PublicStore } from './data'

type Data = NonNullable<Awaited<ReturnType<typeof loadStorefront>>>

// Vitrine pública. O tema (cores) vem da lojista; os dados vêm do banco com RLS
// (só loja ativa e produtos publicados aparecem para visitantes).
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
  } as CSSProperties

  return (
    <div style={style} className="flex min-h-dvh flex-col bg-brand-bg text-neutral-900">
      {data.store.status !== 'active' && (
        <p className="bg-amber-100 p-2 text-center text-sm text-amber-900">Prévia: esta loja ainda não está no ar.</p>
      )}
      <StoreHeader store={data.store} base={base} />
      <div className="flex-1">
        <Routes>
          <Route index element={<Home data={data} base={base} />} />
          <Route path="p/:productSlug" element={<ProductPage data={data} base={base} />} />
          <Route path="*" element={<Home data={data} base={base} />} />
        </Routes>
      </div>
      <StoreFooter store={data.store} />
    </div>
  )
}

function StoreHeader({ store, base }: { store: PublicStore; base: string }) {
  const free = store.settings.free_shipping_threshold_cents
  return (
    <header>
      {free ? <p className="bg-brand py-2 text-center text-xs font-medium tracking-wide text-brand-bg">FRETE GRÁTIS ACIMA DE {formatBRL(free)}</p> : null}
      <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-5">
        <Link to={base || '/'} className="flex items-center gap-3">
          {store.logo_path
            ? <img src={imageUrl(store.logo_path)} alt={store.name} className="h-12 w-auto max-w-[200px] object-contain" />
            : <span className="text-2xl font-semibold tracking-tight text-brand">{store.name}</span>}
        </Link>
      </div>
    </header>
  )
}

function StoreFooter({ store }: { store: PublicStore }) {
  const { whatsapp, instagram } = store.settings
  return (
    <footer className="mt-12 border-t border-black/10 px-4 py-8 text-center text-sm text-neutral-600">
      <div className="flex justify-center gap-6">
        {instagram && <a className="underline" href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer">Instagram</a>}
        {whatsapp && <a className="underline" href={whatsappLink(whatsapp, `Olá, ${store.name}!`)} target="_blank" rel="noreferrer">WhatsApp</a>}
      </div>
      <p className="mt-4 text-xs text-neutral-400">{store.name} · Loja criada com LojaFácil</p>
    </footer>
  )
}

function ProductCard({ p, base }: { p: PublicProduct; base: string }) {
  const cover = p.product_images[0]
  const soldOut = p.product_variants.every((v) => v.stock <= 0)
  return (
    <Link to={`${base}/p/${p.slug}`} className="group flex flex-col gap-2">
      <span className="relative aspect-[3/4] overflow-hidden rounded-brand bg-black/5">
        {cover && <img src={imageUrl(cover.path)} alt={cover.alt ?? p.name} loading="lazy" className="size-full object-cover transition group-hover:scale-[1.02]" />}
        {soldOut && <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-xs">Esgotado</span>}
        {!soldOut && p.compare_at_price_cents && <span className="absolute left-2 top-2 rounded bg-brand-accent px-2 py-0.5 text-xs text-white">Oferta</span>}
      </span>
      <span className="text-sm leading-snug">{p.name}</span>
      <span className="flex items-baseline gap-2">
        <span className="font-semibold text-brand">{formatBRL(p.price_cents)}</span>
        {p.compare_at_price_cents && <span className="text-xs text-neutral-400 line-through">{formatBRL(p.compare_at_price_cents)}</span>}
      </span>
    </Link>
  )
}

function Home({ data, base }: { data: Data; base: string }) {
  const [category, setCategory] = useState<string>('')
  const [q, setQ] = useState('')
  const featured = data.products.filter((p) => p.featured)
  const list = useMemo(() => {
    const term = normalizeSearch(q)
    return data.products.filter((p) => (!category || p.category_id === category)
      && (!term || normalizeSearch(`${p.name} ${p.description ?? ''}`).includes(term)))
  }, [data.products, category, q])

  if (data.products.length === 0) return <p className="p-10 text-center text-neutral-500">Em breve, novidades por aqui.</p>
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4">
      {featured.length > 0 && !q && !category && (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-brand">Destaques</h2>
          <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
            {featured.map((p) => <div key={p.id} className="w-40 shrink-0 snap-start sm:w-52"><ProductCard p={p} base={base} /></div>)}
          </div>
        </section>
      )}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-brand">Todos os produtos</h2>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar produtos" aria-label="Buscar produtos"
            className="h-11 rounded-brand border border-black/15 bg-white px-3 text-base sm:w-64" />
        </div>
        {data.categories.length > 0 && <CategoryChips categories={data.categories} value={category} onChange={setCategory} />}
        {list.length === 0 ? <p className="py-8 text-center text-neutral-500">Nenhum produto encontrado.</p> : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((p) => <ProductCard key={p.id} p={p} base={base} />)}
          </div>
        )}
      </section>
    </main>
  )
}

function CategoryChips({ categories, value, onChange }: { categories: PublicCategory[]; value: string; onChange: (v: string) => void }) {
  const all = [{ id: '', name: 'Todos' }, ...categories]
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Categorias">
      {all.map((c) => (
        <button key={c.id} role="tab" aria-selected={value === c.id} onClick={() => onChange(c.id)}
          className={cn('whitespace-nowrap rounded-full border px-4 py-1.5 text-sm',
            value === c.id ? 'border-brand bg-brand text-brand-bg' : 'border-black/15 bg-white')}>{c.name}</button>
      ))}
    </div>
  )
}

function ProductPage({ data, base }: { data: Data; base: string }) {
  const { productSlug } = useParams()
  const p = data.products.find((x) => x.slug === productSlug)
  const [imgIdx, setImgIdx] = useState(0)
  const [variantId, setVariantId] = useState<string>('')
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

  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2 md:gap-10">
      <section className="flex flex-col gap-2">
        <div className="aspect-[3/4] overflow-hidden rounded-brand bg-black/5">
          {images[imgIdx] && <img src={imageUrl(images[imgIdx].path)} alt={images[imgIdx].alt ?? p.name} className="size-full object-cover" />}
        </div>
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto">
            {images.map((im, i) => (
              <button key={im.path} onClick={() => setImgIdx(i)} aria-label={`Foto ${i + 1}`}
                className={cn('aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-md border-2', i === imgIdx ? 'border-brand' : 'border-transparent')}>
                <img src={imageUrl(im.path)} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </section>
      <section className="flex flex-col gap-5">
        <Link to={base || '/'} className="text-sm text-neutral-500">← Voltar</Link>
        <h1 className="text-2xl font-semibold leading-tight">{p.name}</h1>
        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-semibold text-brand">{formatBRL(price)}</span>
          {p.compare_at_price_cents && <span className="text-neutral-400 line-through">{formatBRL(p.compare_at_price_cents)}</span>}
        </div>
        {p.product_variants.some((v) => v.color) && (
          <div className="flex flex-col gap-2">
            <p className="text-sm">Cor: <strong>{variant?.color ?? '—'}</strong>{variant?.size && variant.size !== 'Único' ? ` · Tamanho ${variant.size}` : ''}</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cores">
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
          {inStock ? (variant!.stock <= 3 ? `Últimas ${variant!.stock} unidades` : 'Em estoque') : 'Esgotado nesta opção'}
        </p>
        {wa ? (
          <a href={inStock ? whatsappLink(wa, message) : undefined} target="_blank" rel="noreferrer" aria-disabled={!inStock}
            className={cn('flex h-12 items-center justify-center rounded-brand bg-brand font-medium text-brand-bg', !inStock && 'pointer-events-none opacity-40')}>
            Comprar pelo WhatsApp
          </a>
        ) : <p className="rounded-brand bg-black/5 p-3 text-sm text-neutral-600">Compras on-line em breve.</p>}
        {p.description && <div className="whitespace-pre-line leading-relaxed text-neutral-700">{p.description}</div>}
        {data.store.settings.free_shipping_threshold_cents && (
          <p className="text-sm text-neutral-600">Frete grátis em compras acima de {formatBRL(data.store.settings.free_shipping_threshold_cents)}.</p>
        )}
      </section>
    </main>
  )
}
