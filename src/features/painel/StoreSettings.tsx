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
type Settings = { whatsapp?: string; instagram?: string; tagline?: string; free_shipping_threshold_cents?: number; [k: string]: unknown }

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
  const [logoPath, setLogoPath] = useState<string | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const isOwner = store.role === 'owner'

  useEffect(() => {
    supabase.from('stores').select('name, theme, settings, logo_path').eq('id', store.id).single().then(({ data }) => {
      if (!data) return
      const s = (data.settings ?? {}) as Settings
      setName(data.name); setTheme((data.theme ?? {}) as Theme); setSettings(s); setLogoPath(data.logo_path)
      setWhatsapp(s.whatsapp ?? ''); setInstagram(s.instagram ?? ''); setTagline(s.tagline ?? '')
      setFreeShip(s.free_shipping_threshold_cents ? formatBRL(s.free_shipping_threshold_cents).replace(/^R\$\s?/, '') : '')
      setLoaded(true)
    })
  }, [store.id])

  async function save(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const wa = onlyDigits(whatsapp)
    if (wa && (wa.length < 10 || wa.length > 13)) return setMsg({ tone: 'error', text: 'WhatsApp inválido. Use DDD + número, ex.: (62) 99999-9999.' })
    const fs = freeShip.trim() ? parseBRL(freeShip) : null
    if (freeShip.trim() && fs === null) return setMsg({ tone: 'error', text: 'Valor de frete grátis inválido. Ex.: 399,00' })
    setBusy(true)
    try {
      let logo_path = logoPath
      if (logoFile) {
        logo_path = await uploadStoreImage(store.id, 'logo', logoFile)
        if (logoPath) await supabase.storage.from(BUCKET).remove([logoPath])
      }
      const newSettings: Settings = { ...settings, whatsapp: wa || undefined, instagram: normalizeInstagram(instagram) || undefined, tagline: tagline.trim().slice(0, 140) || undefined,
        free_shipping_threshold_cents: fs ?? undefined }
      const { error } = await supabase.from('stores').update({ name: name.trim(), theme: theme as NonNullable<Json>, settings: JSON.parse(JSON.stringify(newSettings)) as NonNullable<Json>, logo_path }).eq('id', store.id)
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
      <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Salvar configurações'}</Button>
    </form>
  )
}
