import type { PublicPage, PublicStore } from './data'

// Textos-padrão das políticas da loja (CDC art. 26 e 49; Decreto 7.962/2013 art. 5º).
// A lojista pode publicar a própria versão no painel; enquanto não publicar, a loja usa estes.
// São modelos: a lojista deve revisar com o contador/advogado dela.

export const POLICY_SLUGS = { returns: 'trocas-e-devolucoes', shipping: 'entrega', about: 'sobre' } as const

function contact(store: PublicStore) {
  const s = store.settings
  const parts = [s.whatsapp ? `WhatsApp ${formatPhone(s.whatsapp)}` : null, s.legal?.email ? `e-mail ${s.legal.email}` : null].filter(Boolean)
  return parts.length ? parts.join(' ou ') : 'os canais de contato informados nesta loja'
}
export function formatPhone(d: string) {
  const n = d.replace(/^55(?=\d{10,11}$)/, '')
  return n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : n.length === 10 ? `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}` : d
}

export function defaultPolicy(kind: 'returns' | 'shipping' | 'about', store: PublicStore): PublicPage {
  const c = contact(store)
  if (kind === 'returns') return {
    kind, slug: POLICY_SLUGS.returns, title: 'Trocas e devoluções',
    content: `Direito de arrependimento
Nas compras feitas pela internet, você pode desistir em até 7 (sete) dias corridos a partir do recebimento do produto, sem precisar dar motivo (art. 49 do Código de Defesa do Consumidor).

Como pedir: fale com a loja pelo mesmo canal em que comprou — ${c} — informando o número do pedido. Vamos confirmar o recebimento do seu pedido de desistência.

Devolução do valor: o valor pago, inclusive o frete, é devolvido de imediato e atualizado, pela mesma forma de pagamento ou como combinarmos com você. O envio de volta do produto não tem custo para você.

Produto com defeito
Se o produto apresentar defeito, você pode reclamar em até 90 dias (art. 26 do CDC). Vamos consertar, trocar por outro igual ou devolver o valor, conforme a lei.

Troca por tamanho, cor ou modelo
Fora dos casos acima, trocas por preferência seguem a combinação com a loja. Fale com a gente antes de enviar o produto.`,
  }
  if (kind === 'shipping') return {
    kind, slug: POLICY_SLUGS.shipping, title: 'Entrega',
    content: `Formas de entrega
${store.settings.shipping?.pickup_enabled ? `• Retirada: ${store.settings.shipping.pickup_address || 'local combinado pelo WhatsApp'}.\n` : ''}• Entrega no endereço informado no pedido.

Valor do frete
${store.settings.free_shipping_threshold_cents ? 'Frete grátis acima do valor informado no topo da loja. ' : ''}${store.settings.shipping?.delivery_fee_cents != null ? 'O valor do frete aparece ao finalizar o pedido.' : 'O valor do frete é combinado com você pelo WhatsApp antes do pagamento.'}

Prazo
O prazo de envio e de entrega é informado ao confirmar o pedido${store.settings.shipping?.delivery_note ? ` (${store.settings.shipping.delivery_note})` : ''}.

Dúvidas: ${c}.`,
  }
  return { kind, slug: POLICY_SLUGS.about, title: `Sobre a ${store.name}`, content: store.settings.tagline ?? '' }
}

/** Página publicada pela lojista, ou o padrão (trocas e entrega sempre existem). */
export function findPage(slug: string, pages: PublicPage[], store: PublicStore): PublicPage | null {
  const own = pages.find((p) => p.slug === slug)
  if (own) return own
  if (slug === POLICY_SLUGS.returns) return defaultPolicy('returns', store)
  if (slug === POLICY_SLUGS.shipping) return defaultPolicy('shipping', store)
  return null
}
