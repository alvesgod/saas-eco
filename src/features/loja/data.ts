import { supabase } from '@/lib/supabase'

export type PublicStore = {
  id: string; name: string; slug: string; status: string; logo_path: string | null
  theme: { primary?: string; secondary?: string; accent?: string; radius?: string }
  settings: { whatsapp?: string; instagram?: string; free_shipping_threshold_cents?: number; tagline?: string
    shipping?: { pickup_enabled?: boolean; pickup_address?: string; delivery_fee_cents?: number; delivery_note?: string }
    legal?: { name?: string; document?: string; address?: string; email?: string } }
  template: { code: string } | null
}
export type PublicPage = { kind: string; slug: string; title: string; content: string }
export type PublicBanner = { id: string; image_path: string; title: string | null; subtitle: string | null; button_label: string | null; link_url: string | null }
export type PublicVariant = { id: string; color: string | null; color_hex: string | null; size: string; stock: number; price_cents: number | null; position: number }
export type PublicProduct = {
  id: string; name: string; slug: string; description: string | null; price_cents: number; compare_at_price_cents: number | null
  featured: boolean; category_id: string | null; position: number; created_at: string
  product_images: { path: string; position: number; alt: string | null }[]
  product_variants: PublicVariant[]
}
export type PublicCategory = { id: string; name: string; slug: string }

export async function loadStorefront(slug: string) {
  const { data: store } = await supabase.from('stores')
    .select('id, name, slug, status, logo_path, theme, settings, template:templates(code)').eq('slug', slug).maybeSingle()
  if (!store) return null
  const [products, categories, banners, pages] = await Promise.all([
    supabase.from('products')
      .select('id, name, slug, description, price_cents, compare_at_price_cents, featured, category_id, position, created_at, product_images(path, position, alt), product_variants(id, color, color_hex, size, stock, price_cents, position)')
      .eq('store_id', store.id).eq('status', 'active').order('position').order('created_at', { ascending: false }),
    supabase.from('categories').select('id, name, slug').eq('store_id', store.id).order('position').order('name'),
    supabase.from('banners').select('id, image_path, title, subtitle, button_label, link_url')
      .eq('store_id', store.id).eq('active', true).order('position').order('created_at'),
    supabase.from('store_pages').select('kind, slug, title, content').eq('store_id', store.id).eq('published', true).order('created_at'),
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
    banners: (banners.data ?? []) as PublicBanner[],
    pages: (pages.data ?? []) as PublicPage[],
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

/** Link de banner: '/...' é relativo à loja; 'https://' é externo. */
export function bannerHref(link: string | null, base: string): { href: string; external: boolean } | null {
  if (!link) return null
  if (link.startsWith('https://')) return { href: link, external: true }
  if (link.startsWith('/')) return { href: `${base}${link === '/' ? '' : link}` || '/', external: false }
  return null
}
