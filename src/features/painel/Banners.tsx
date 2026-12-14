import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { imageUrl, uploadStoreImage, BUCKET } from '@/lib/images'
import { friendlyError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { useStore } from './StoreContext'

type Banner = {
  id: string; image_path: string; title: string | null; subtitle: string | null; button_label: string | null
  link_url: string | null; position: number; active: boolean
}
type Opt = { slug: string; name: string }
const MAX = 8

/** Converte o link salvo em (tipo, valor) para o formulário. */
function parseLink(l: string | null): [string, string] {
  if (!l) return ['none', '']
  if (l === '/#produtos') return ['all', '']
  if (l.startsWith('/?c=')) return ['cat', l.slice(4)]
  if (l.startsWith('/p/')) return ['prod', l.slice(3)]
  return ['url', l]
}
function buildLink(kind: string, value: string): string | null {
  if (kind === 'all') return '/#produtos'
  if (kind === 'cat' && value) return `/?c=${value}`
  if (kind === 'prod' && value) return `/p/${value}`
  if (kind === 'url' && value) return value.trim()
  return null
}

export function Banners() {
  const { store } = useStore()
  const [items, setItems] = useState<Banner[] | null>(null)
  const [cats, setCats] = useState<Opt[]>([])
  const [prods, setProds] = useState<Opt[]>([])
  const [editing, setEditing] = useState<Banner | 'new' | null>(null)
  const [error, setError] = useState('')

  async function load() {
    const [b, c, p] = await Promise.all([
      supabase.from('banners').select('id, image_path, title, subtitle, button_label, link_url, position, active').eq('store_id', store.id).order('position').order('created_at'),
      supabase.from('categories').select('slug, name').eq('store_id', store.id).order('name'),
      supabase.from('products').select('slug, name').eq('store_id', store.id).order('name'),
    ])
    if (b.error) return setError('Não foi possível carregar os banners.')
    setItems(b.data as Banner[]); setCats(c.data ?? []); setProds(p.data ?? [])
  }
  useEffect(() => { load() }, [store.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function move(i: number, dir: -1 | 1) {
    if (!items) return
    const j = i + dir
    if (j < 0 || j >= items.length) return
    const list = [...items];[list[i], list[j]] = [list[j], list[i]]
    setItems(list)
    await Promise.all(list.map((b, k) => supabase.from('banners').update({ position: k }).eq('id', b.id)))
  }
  async function toggle(b: Banner) {
    const { error } = await supabase.from('banners').update({ active: !b.active }).eq('id', b.id)
    if (error) return setError(friendlyError(error))
    load()
  }
  async function remove(b: Banner) {
    if (!confirm('Excluir este banner?')) return
    const { error } = await supabase.from('banners').delete().eq('id', b.id)
    if (error) return setError(friendlyError(error))
    await supabase.storage.from(BUCKET).remove([b.image_path])
    load()
  }

  if (!items) return error ? <Notice tone="error">{error}</Notice> : <p className="text-neutral-500">Carregando…</p>
  if (editing) return <BannerForm banner={editing === 'new' ? null : editing} position={items.length} cats={cats} prods={prods}
    onDone={() => { setEditing(null); load() }} />

  return (
    <div className="flex flex-col gap-4">
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">Imagens grandes no topo da loja. Passam sozinhas a cada 6 segundos.</p>
        <Button onClick={() => setEditing('new')} disabled={items.length >= MAX}>Novo banner</Button>
      </div>
      {items.length === 0 && <Notice>Sem banner, a loja mostra uma capa automática com o nome e as fotos dos produtos. Adicione um banner para divulgar coleções e promoções.</Notice>}
      <ul className="flex flex-col gap-3">
        {items.map((b, i) => (
          <li key={b.id} className="flex flex-col gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center">
            <img src={imageUrl(b.image_path)} alt="" className="aspect-[16/7] w-full rounded-lg object-cover sm:w-48" />
            <div className="flex-1">
              <p className="font-medium">{b.title || <span className="text-neutral-400">Sem título</span>}</p>
              {b.subtitle && <p className="text-sm text-neutral-500">{b.subtitle}</p>}
              <p className="mt-1 text-xs">{b.active ? <span className="text-emerald-700">Visível na loja</span> : <span className="text-neutral-500">Oculto</span>}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="h-9 px-3" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir">↑</Button>
              <Button variant="outline" className="h-9 px-3" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Descer">↓</Button>
              <Button variant="outline" className="h-9 px-3" onClick={() => toggle(b)}>{b.active ? 'Ocultar' : 'Mostrar'}</Button>
              <Button variant="outline" className="h-9 px-3" onClick={() => setEditing(b)}>Editar</Button>
              <Button variant="ghost" className="h-9 px-3 text-red-700" onClick={() => remove(b)}>Excluir</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function BannerForm({ banner, position, cats, prods, onDone }: { banner: Banner | null; position: number; cats: Opt[]; prods: Opt[]; onDone: () => void }) {
  const { store } = useStore()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState(banner ? imageUrl(banner.image_path) : undefined)
  const [title, setTitle] = useState(banner?.title ?? '')
  const [subtitle, setSubtitle] = useState(banner?.subtitle ?? '')
  const [button, setButton] = useState(banner?.button_label ?? '')
  const [[kind, value], setLink] = useState(parseLink(banner?.link_url ?? null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(e: FormEvent) {
    e.preventDefault(); setError('')
    if (!banner && !file) return setError('Escolha uma imagem.')
    const link = buildLink(kind, value)
    if (kind === 'url' && link && !link.startsWith('https://')) return setError('O link externo precisa começar com https://')
    setBusy(true)
    try {
      let image_path = banner?.image_path
      if (file) image_path = await uploadStoreImage(store.id, 'banners', file)
      const row = { title: title.trim() || null, subtitle: subtitle.trim() || null, button_label: button.trim() || null, link_url: link }
      const { error } = banner
        ? await supabase.from('banners').update({ ...row, image_path }).eq('id', banner.id)
        : await supabase.from('banners').insert({ ...row, image_path: image_path!, store_id: store.id, position })
      if (error) throw error
      if (banner && file) await supabase.storage.from(BUCKET).remove([banner.image_path])
      onDone()
    } catch (err) { setError(friendlyError(err)); setBusy(false) }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5" noValidate>
      <h2 className="text-lg font-semibold">{banner ? 'Editar banner' : 'Novo banner'}</h2>
      {error && <Notice tone="error">{error}</Notice>}
      <label className="flex cursor-pointer flex-col gap-2">
        <span className="text-sm font-medium">Imagem</span>
        <span className="grid aspect-[16/7] place-items-center overflow-hidden rounded-xl border-2 border-dashed bg-neutral-50 text-sm text-neutral-500">
          {preview ? <img src={preview} alt="" className="size-full object-cover" /> : 'Toque para escolher a foto'}
        </span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
          const f = e.target.files?.[0]; if (!f) return
          setFile(f); setPreview(URL.createObjectURL(f))
        }} />
        <span className="text-sm text-neutral-500">Use foto na horizontal (ex.: 1600×700). No celular a loja mostra o centro da imagem.</span>
      </label>
      <Field label="Título (opcional)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Nova coleção" />
      <Field label="Frase (opcional)" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={200} placeholder="Peças que acompanham o seu ritmo" />
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium" htmlFor="bn-link">Ao tocar no banner, abrir</label>
        <select id="bn-link" value={kind} onChange={(e) => setLink([e.target.value, ''])} className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-base">
          <option value="none">Nada (só imagem)</option>
          <option value="all">Todos os produtos</option>
          {cats.length > 0 && <option value="cat">Uma categoria</option>}
          {prods.length > 0 && <option value="prod">Um produto</option>}
          <option value="url">Outro link (https://)</option>
        </select>
        {(kind === 'cat' || kind === 'prod') && (
          <select aria-label={kind === 'cat' ? 'Categoria' : 'Produto'} value={value} onChange={(e) => setLink([kind, e.target.value])} className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-base">
            <option value="">Escolha…</option>
            {(kind === 'cat' ? cats : prods).map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
          </select>
        )}
        {kind === 'url' && <input aria-label="Link" value={value} onChange={(e) => setLink(['url', e.target.value])} placeholder="https://" className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-base" />}
      </div>
      {kind !== 'none' && <Field label="Texto do botão (opcional)" value={button} onChange={(e) => setButton(e.target.value)} maxLength={40} placeholder="Comprar agora" />}
      <div className="flex gap-3">
        <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Salvar banner'}</Button>
        <Button type="button" variant="outline" onClick={onDone} disabled={busy}>Cancelar</Button>
      </div>
    </form>
  )
}
