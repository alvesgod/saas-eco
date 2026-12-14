import { supabase } from '@/lib/supabase'

export type PublicStore = {
  id: string; name: string; slug: string; status: string; logo_path: string | null
  theme: { primary?: string; secondary?: string; accent?: string; radius?: string }
  settings: { whatsapp?: string; instagram?: string; free_shipping_threshold_cents?: number }
}
export type PublicVariant = { id: string; color: string | null; color_hex: string | null; size: string; stock: number; price_cents: number | null; position: number }
export type PublicProduct = {
  id: string; name: string; slug: string; description: string | null; price_cents: number; compare_at_price_cents: number | null
  featured: boolean; category_id: string | null; position: number
  product_images: { path: string; position: number; alt: string | null }[]
  product_variants: PublicVariant[]
}
export type PublicCategory = { id: string; name: string; slug: string }

export async function loadStorefront(slug: string) {
  const { data: store } = await supabase.from('stores')
    .select('id, name, slug, status, logo_path, theme, settings').eq('slug', slug).maybeSingle()
  if (!store) return null
  const [products, categories] = await Promise.all([
    supabase.from('products')
      .select('id, name, slug, description, price_cents, compare_at_price_cents, featured, category_id, position, product_images(path, position, alt), product_variants(id, color, color_hex, size, stock, price_cents, position)')
      .eq('store_id', store.id).eq('status', 'active').order('position').order('created_at', { ascending: false }),
    supabase.from('categories').select('id, name, slug').eq('store_id', store.id).order('position').order('name'),
  ])
  const prods = ((products.data ?? []) as PublicProduct[]).map((p) => ({
    ...p,
    product_images: [...p.product_images].sort((a, b) => a.position - b.position),
    product_variants: [...p.product_variants].sort((a, b) => a.position - b.position),
  }))
  const used = new Set(prods.map((p) => p.category_id))
  return {
    store: store as unknown as PublicStore,
    products: prods,
    categories: ((categories.data ?? []) as PublicCategory[]).filter((c) => used.has(c.id)),
  }
}

/** Link de WhatsApp com a mensagem do pedido já escrita. */
export function whatsappLink(phoneDigits: string, message: string): string {
  const phone = phoneDigits.length <= 11 ? `55${phoneDigits}` : phoneDigits
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export function normalizeSearch(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}
