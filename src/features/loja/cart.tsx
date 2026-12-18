import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { PublicProduct, PublicVariant } from './data'

// Sacola guardada no aparelho da cliente (por loja). Preço e estoque são sempre
// conferidos de novo no servidor ao finalizar — aqui é só a lista do que ela escolheu.
type Stored = { v: string; q: number }[]
export type CartLine = { product: PublicProduct; variant: PublicVariant; qty: number; price: number }
type Cart = {
  lines: CartLine[]; count: number; subtotal: number
  add: (variantId: string, qty?: number) => void; setQty: (variantId: string, qty: number) => void; clear: () => void
}
const CartContext = createContext<Cart | null>(null)
export const MAX_QTY = 10

export function CartProvider({ storeId, products, children }: { storeId: string; products: PublicProduct[]; children: ReactNode }) {
  const key = `lf_cart_${storeId}`
  const [items, setItems] = useState<Stored>(() => {
    try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(items)) } catch { /* modo privado */ } }, [key, items])

  const cart = useMemo<Cart>(() => {
    const byVariant = new Map<string, { product: PublicProduct; variant: PublicVariant }>()
    for (const p of products) for (const v of p.product_variants) byVariant.set(v.id, { product: p, variant: v })
    const lines = items.flatMap(({ v, q }) => {
      const hit = byVariant.get(v)
      if (!hit || hit.variant.stock <= 0) return []
      const qty = Math.min(q, hit.variant.stock, MAX_QTY)
      return [{ ...hit, qty, price: hit.variant.price_cents ?? hit.product.price_cents }]
    })
    const setQty = (variantId: string, qty: number) =>
      setItems((cur) => qty <= 0 ? cur.filter((x) => x.v !== variantId) : cur.map((x) => (x.v === variantId ? { ...x, q: qty } : x)))
    return {
      lines,
      count: lines.reduce((s, l) => s + l.qty, 0),
      subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0),
      add: (variantId, qty = 1) => setItems((cur) => {
        const ex = cur.find((x) => x.v === variantId)
        return ex ? cur.map((x) => (x.v === variantId ? { ...x, q: Math.min(x.q + qty, MAX_QTY) } : x)) : [...cur, { v: variantId, q: qty }]
      }),
      setQty,
      clear: () => setItems([]),
    }
  }, [items, products])
  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>
}

export function useCart() {
  const c = useContext(CartContext)
  if (!c) throw new Error('useCart fora da loja')
  return c
}

export function lineLabel(v: PublicVariant) {
  return [v.color, v.size !== 'Único' ? v.size : null].filter(Boolean).join(' / ')
}
