import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { formatBRL } from '@/lib/money'
import { imageUrl } from '@/lib/images'
import { Notice } from '@/components/ui/notice'
import { buttonVariants } from '@/components/ui/button'
import { useStore } from '../StoreContext'

type Item = {
  id: string; name: string; price_cents: number; status: 'draft' | 'active' | 'archived'; featured: boolean
  product_images: { path: string; position: number }[]; product_variants: { stock: number }[]
}
const STATUS = { draft: 'Rascunho', active: 'Publicado', archived: 'Arquivado' }

export function ProductList() {
  const { store } = useStore()
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    supabase.from('products')
      .select('id, name, price_cents, status, featured, product_images(path, position), product_variants(stock)')
      .eq('store_id', store.id).order('position').order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setError(true) : setItems(data as Item[])))
  }, [store.id])

  if (error) return <Notice tone="error">Não foi possível carregar os produtos.</Notice>
  if (!items) return <p className="text-neutral-500">Carregando…</p>
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-500">{items.length} produto(s)</p>
        <Link to="novo" className={buttonVariants()}>Novo produto</Link>
      </div>
      {items.length === 0 && <Notice>Você ainda não cadastrou produtos. Comece pelo botão "Novo produto".</Notice>}
      <ul className="flex flex-col divide-y rounded-2xl border">
        {items.map((p) => {
          const cover = [...p.product_images].sort((a, b) => a.position - b.position)[0]
          const stock = p.product_variants.reduce((s, v) => s + v.stock, 0)
          return (
            <li key={p.id}>
              <Link to={p.id} className="flex items-center gap-3 p-3 hover:bg-neutral-50">
                <span className="size-16 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                  {cover && <img src={imageUrl(cover.path)} alt="" className="size-full object-cover" loading="lazy" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}{p.featured && ' ★'}</span>
                  <span className="block text-sm text-neutral-500">{formatBRL(p.price_cents)} · {stock} em estoque</span>
                </span>
                <span className={p.status === 'active' ? 'text-xs text-emerald-700' : 'text-xs text-neutral-500'}>{STATUS[p.status]}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
