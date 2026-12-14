// Descobre qual loja abrir a partir do endereço acessado.
//   olli.lojafacil.com.br      -> loja "olli"
//   lojafacil.com.br/loja/olli -> loja "olli" (fallback / desenvolvimento)
//   lojafacil.com.br           -> site da plataforma
export const RESERVED_SUBDOMAINS = new Set([
  'admin', 'app', 'api', 'www', 'painel', 'loja', 'lojas', 'mail', 'email', 'suporte', 'ajuda',
  'help', 'status', 'blog', 'static', 'assets', 'cdn', 'login', 'cadastro', 'conta', 'checkout',
  'lojafacil', 'dev', 'staging', 'teste', 'test',
])

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/

export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug) && !RESERVED_SUBDOMAINS.has(slug)
}

export function storeSlugFromHost(hostname: string, rootDomain: string): string | null {
  const host = hostname.toLowerCase().replace(/\.$/, '').split(':')[0]
  const root = rootDomain.toLowerCase()
  if (!root || host === root || !host.endsWith(`.${root}`)) return null
  const sub = host.slice(0, -(root.length + 1))
  return isValidSlug(sub) ? sub : null
}

/**
 * Endereço público da loja.
 * Com domínio próprio (VITE_ROOT_DOMAIN): https://{slug}.{dominio}
 * Sem domínio (ex.: endereço grátis do Netlify): {site}/loja/{slug}
 */
export function storeUrl(slug: string, rootDomain: string, origin: string): string {
  return rootDomain ? `https://${slug}.${rootDomain}` : `${origin.replace(/\/$/, '')}/loja/${slug}`
}
