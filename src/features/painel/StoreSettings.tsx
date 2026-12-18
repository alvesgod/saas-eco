import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { formatBRL, parseBRL } from '@/lib/money'
import { imageUrl, uploadStoreImage, BUCKET } from '@/lib/images'
import { friendlyError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { useStore } from './StoreContext'
import type { Json } from '@/lib/database.types'

type Theme = { primary?: string; secondary?: string; accent?: string; [k: string]: unknown }
type Shipping = { pickup_enabled?: boolean; pickup_address?: string; delivery_fee_cents?: number; delivery_note?: string }
type Legal = { name?: string; document?: string; address?: string; email?: string }
type Tpl = { id: string; name: string; description: string | null; default_theme: Theme }
type Settings = { legal?: Legal; whatsapp?: string; instagram?: string; tagline?: string; shipping?: Shipping; free_shipping_threshold_cents?: number; [k: string]: unknown }

export function onlyDigits(s: string) { return s.replace(/\D/g, '') }
export function normalizeInstagram(s: string) { return s.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '') }

export function StoreSettings() {
  const { store, reload } = useStore()
  const [loaded, setLoaded] = useState(false)
  const [name, setName] = useState('')
  const [theme, setTheme] = useState<Theme>({})
  const [settings, setSettings] = useState<Settings>({})
  const [whatsapp, setWhatsapp] = useState('')
  const [instagram, setInstagram] = useState('')
  const [tagline, setTagline] = useState('')
  const [freeShip, setFreeShip] = useState('')
  const [fee, setFee] = useState('')
  const [feeNote, setFeeNote] = useState('')
  const [pickup, setPickup] = useState(false)
  const [pickupAddr, setPickupAddr] = useState('')
  const [legal, setLegal] = useState<Legal>({})
  const [templates, setTemplates] = useState<Tpl[]>([])
  const [templateId, setTemplateId] = useState('')
  const [logoPath, setLogoPath] = useState<string | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const isOwner = store.role === 'owner'

  useEffect(() => {
    supabase.from('stores').select('name, theme, settings, logo_path, template_id').eq('id', store.id).single().then(({ data }) => {
      if (!data) return
      const s = (data.settings ?? {}) as Settings
      setName(data.name); setTheme((data.theme ?? {}) as Theme); setSettings(s); setLogoPath(data.logo_path)
      setWhatsapp(s.whatsapp ?? ''); setInstagram(s.instagram ?? ''); setTagline(s.tagline ?? '')
      setFreeShip(s.free_shipping_threshold_cents ? formatBRL(s.free_shipping_threshold_cents).replace(/^R\$\s?/, '') : '')
      const sh = s.shipping ?? {}
      setFee(sh.delivery_fee_cents != null ? formatBRL(sh.delivery_fee_cents).replace(/^R\$\s?/, '') : '')
      setFeeNote(sh.delivery_note ?? ''); setPickup(Boolean(sh.pickup_enabled)); setPickupAddr(sh.pickup_address ?? '')
      setLegal(s.legal ?? {}); setTemplateId(data.template_id ?? '')
      setLoaded(true)
    })
  }, [store.id])
  useEffect(() => { supabase.from('templates').select('id, name, description, default_theme').eq('active', true).order('position').then(({ data }) => setTemplates((data ?? []) as unknown as Tpl[])) }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const wa = onlyDigits(whatsapp)
    if (wa && (wa.length < 10 || wa.length > 13)) return setMsg({ tone: 'error', text: 'WhatsApp inválido. Use DDD + número, ex.: (62) 99999-9999.' })
    const fs = freeShip.trim() ? parseBRL(freeShip) : null
    if (freeShip.trim() && fs === null) return setMsg({ tone: 'error', text: 'Valor de frete grátis inválido. Ex.: 399,00' })
    const feeCents = fee.trim() ? parseBRL(fee) : null
    if (fee.trim() && feeCents === null) return setMsg({ tone: 'error', text: 'Valor do frete inválido. Ex.: 15,00' })
    setBusy(true)
    try {
      let logo_path = logoPath
      if (logoFile) {
        logo_path = await uploadStoreImage(store.id, 'logo', logoFile)
        if (logoPath) await supabase.storage.from(BUCKET).remove([logoPath])
      }
      const newSettings: Settings = { ...settings, whatsapp: wa || undefined, instagram: normalizeInstagram(instagram) || undefined, tagline: tagline.trim().slice(0, 140) || undefined,
        free_shipping_threshold_cents: fs ?? undefined,
        shipping: { delivery_fee_cents: feeCents ?? undefined, delivery_note: feeNote.trim().slice(0, 80) || undefined,
          pickup_enabled: pickup, pickup_address: pickupAddr.trim().slice(0, 200) || undefined },
        legal: { name: legal.name?.trim().slice(0, 120) || undefined, document: legal.document?.trim().slice(0, 20) || undefined,
          address: legal.address?.trim().slice(0, 200) || undefined, email: legal.email?.trim().slice(0, 120) || undefined } }
      const { error } = await supabase.from('stores').update({ name: name.trim(), theme: theme as NonNullable<Json>, settings: JSON.parse(JSON.stringify(newSettings)) as NonNullable<Json>, logo_path, template_id: templateId }).eq('id', store.id)
      if (error) throw error
      setLogoPath(logo_path); setLogoFile(null); setSettings(newSettings)
      setMsg({ tone: 'success', text: 'Configurações salvas.' })
      reload()
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) })
    } finally { setBusy(false) }
  }

  if (!loaded) return <p className="text-neutral-500">Carregando…</p>
  if (!isOwner) return <Notice>Somente a dona da loja altera as configurações.</Notice>
  const colors: Array<[keyof Theme, string]> = [['primary', 'Cor principal'], ['secondary', 'Cor de fundo'], ['accent', 'Cor de destaque']]
  return (
    <form onSubmit={save} className="flex flex-col gap-6" noValidate>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <section className="flex flex-col gap-4">
        <h2 className="font-medium">Loja</h2>
        <Field label="Nome da loja" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        {templates.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tpl" className="text-sm font-medium">Modelo da loja</label>
            <select id="tpl" value={templateId} className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-base" onChange={(e) => {
              const t = templates.find((x) => x.id === e.target.value); if (!t) return
              setTemplateId(t.id); setTheme(t.default_theme)
            }}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.description}</option>)}
            </select>
            <p className="text-sm text-neutral-500">Ao trocar o modelo, as cores voltam ao padrão dele (você pode ajustar abaixo).</p>
          </div>
        )}
        <Field label="Frase da loja (opcional)" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={140} placeholder="Moda fitness para treinar com estilo" hint="Aparece na capa e no rodapé da loja." />
        <div className="flex items-center gap-4">
          <span className="flex size-20 items-center justify-center overflow-hidden rounded-xl border bg-neutral-50">
            {logoFile ? <img src={URL.createObjectURL(logoFile)} alt="" className="size-full object-contain" />
              : logoPath ? <img src={imageUrl(logoPath)} alt="Logo atual" className="size-full object-contain" />
              : <span className="text-xs text-neutral-400">Sem logo</span>}
          </span>
          <label className="cursor-pointer rounded-lg border px-4 py-2 text-sm">
            {logoPath || logoFile ? 'Trocar logo' : 'Enviar logo'}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Cores da marca</h2>
        <div className="grid grid-cols-3 gap-3">
          {colors.map(([key, label]) => (
            <label key={String(key)} className="flex flex-col gap-1.5 text-sm">
              {label}
              <input type="color" value={String(theme[key] ?? '#000000')} onChange={(e) => setTheme((t) => ({ ...t, [key]: e.target.value }))}
                className="h-12 w-full rounded-lg border" />
            </label>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="font-medium">Contato e vendas</h2>
        <Field label="WhatsApp da loja" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="(62) 99999-9999"
          hint="As clientes fecham o pedido por aqui enquanto o pagamento on-line não está ativo." />
        <Field label="Instagram" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@sualoja" />
        <Field label="Frete grátis acima de (R$)" value={freeShip} onChange={(e) => setFreeShip(e.target.value)} inputMode="decimal" placeholder="399,00" hint="Deixe em branco se não oferecer." />
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="font-medium">Entrega</h2>
        <Field label="Valor do frete (R$)" value={fee} onChange={(e) => setFee(e.target.value)} inputMode="decimal" placeholder="15,00"
          hint="Valor único para entregas. Em branco = frete a combinar com a cliente pelo WhatsApp." />
        <Field label="Informação sobre a entrega (opcional)" value={feeNote} onChange={(e) => setFeeNote(e.target.value)} maxLength={80} placeholder="Envio em até 2 dias úteis" />
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="size-5" checked={pickup} onChange={(e) => setPickup(e.target.checked)} /> Cliente pode retirar o pedido com a loja
        </label>
        {pickup && <Field label="Onde retirar" value={pickupAddr} onChange={(e) => setPickupAddr(e.target.value)} maxLength={200} placeholder="Centro de Formosa — combinamos pelo WhatsApp" />}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="font-medium">Dados do vendedor (obrigatório por lei)</h2>
        <p className="text-sm text-neutral-500">O Decreto 7.962/2013 exige que lojas on-line mostrem nome, CPF ou CNPJ, endereço e e-mail. Aparecem no rodapé da loja.</p>
        <Field label="Nome ou razão social" value={legal.name ?? ''} onChange={(e) => setLegal((l) => ({ ...l, name: e.target.value }))} maxLength={120} />
        <Field label="CPF ou CNPJ" value={legal.document ?? ''} onChange={(e) => setLegal((l) => ({ ...l, document: e.target.value }))} maxLength={20} inputMode="numeric"
          hint="Se tiver MEI ou empresa, prefira o CNPJ." />
        <Field label="Endereço" value={legal.address ?? ''} onChange={(e) => setLegal((l) => ({ ...l, address: e.target.value }))} maxLength={200} placeholder="Rua, número — Cidade/UF" />
        <Field label="E-mail de atendimento" type="email" value={legal.email ?? ''} onChange={(e) => setLegal((l) => ({ ...l, email: e.target.value }))} maxLength={120} />
      </section>
      <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Salvar configurações'}</Button>
    </form>
  )
}
