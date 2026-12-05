import { useParams } from 'react-router-dom'

// Fase 8: vitrine pública. O template (elegance/minimal/boutique/active) define o layout;
// as cores/logo da lojista definem a identidade.
export function Storefront({ slug }: { slug?: string }) {
  const params = useParams()
  const storeSlug = slug ?? params.slug
  return <main className="p-6"><h1 className="text-xl font-semibold">Loja: {storeSlug}</h1><p className="text-neutral-500">Vitrine em construção — fase 8.</p></main>
}
