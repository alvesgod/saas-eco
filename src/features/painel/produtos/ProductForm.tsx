import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { formatBRL, parseBRL } from '@/lib/money'
import { imageUrl, uploadStoreImage, BUCKET } from '@/lib/images'
import { slugify } from '@/lib/slug'
import { friendlyError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { useStore } from '../StoreContext'

type Variant = { id?: string; color: string; color_hex: string; size: string; stock: string }
type Img = { id?: string; path?: string; file?: File; preview?: string }
type Category = { id: string; name: string }

const centsToText = (c: number | null | undefined) => (c == null ? '' : formatBRL(c).replace(/^R\$\s?/, '').trim())
const emptyVariant = (): Variant => ({ color: '', color_hex: '#5B4636', size: 'Único', stock: '0' })

export function ProductForm() {
  const { store } = useStore()
  const { id } = useParams()
  const navigate = useNavigate()
  const isNew = !id
  const [loading, setLoading] = useState(!isNew)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [compare, setCompare] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [published, setPublished] = useState(true)
  const [featured, setFeatured] = useState(false)
  const [variants, setVariants] = useState<Variant[]>([emptyVariant()])
  const [removedVariants, setRemovedVariants] = useState<string[]>([])
  const [images, setImages] = useState<Img[]>([])
  const [removedImages, setRemovedImages] = useState<Img[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.from('categories').select('id, name').eq('store_id', store.id).order('position').order('name')
      .then(({ data }) => setCategories(data ?? []))
    if (isNew) return
    supabase.from('products')
      .select('*, product_variants(id, color, color_hex, size, stock, position), product_images(id, path, position)')
      .eq('id', id!).eq('store_id', store.id).single()
      .then(({ data, error }) => {
        setLoading(false)
        if (error || !data) return setError('Produto não encontrado.')
        setName(data.name); setDescription(data.description ?? ''); setPrice(centsToText(data.price_cents))
        setCompare(centsToText(data.compare_at_price_cents)); setCategoryId(data.category_id ?? '')
        setPublished(data.status === 'active'); setFeatured(data.featured)
        const vs = [...data.product_variants].sort((a, b) => a.position - b.position)
        setVariants(vs.length ? vs.map((v) => ({ id: v.id, color: v.color ?? '', color_hex: v.color_hex ?? '#5B4636', size: v.size, stock: String(v.stock) })) : [emptyVariant()])
        setImages([...data.product_images].sort((a, b) => a.position - b.position).map((i) => ({ id: i.id, path: i.path })))
      })
  }, [id, isNew, store.id])

  function addFiles(files: FileList | null) {
    if (!files) return
    const list = Array.from(files).slice(0, 10 - images.length).map((file) => ({ file, preview: URL.createObjectURL(file) }))
    setImages((cur) => [...cur, ...list])
  }
  function removeImage(i: number) {
    const img = images[i]
    if (img.id) setRemovedImages((r) => [...r, img])
    setImages((cur) => cur.filter((_, j) => j !== i))
  }
  function makeCover(i: number) {
    setImages((cur) => [cur[i], ...cur.filter((_, j) => j !== i)])
  }
  function setVariant(i: number, patch: Partial<Variant>) {
    setVariants((cur) => cur.map((v, j) => (j === i ? { ...v, ...patch } : v)))
  }
  function removeVariant(i: number) {
    const v = variants[i]
    if (v.id) setRemovedVariants((r) => [...r, v.id!])
    setVariants((cur) => (cur.length === 1 ? [emptyVariant()] : cur.filter((_, j) => j !== i)))
  }

  async function uniqueSlug(base: string): Promise<string> {
    const { data } = await supabase.from('products').select('slug').eq('store_id', store.id).like('slug', `${base}%`)
    const taken = new Set((data ?? []).map((d) => d.slug))
    if (!taken.has(base)) return base
    let n = 2
    while (taken.has(`${base}-${n}`)) n++
    return `${base}-${n}`
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    const price_cents = parseBRL(price)
    const compare_cents = compare.trim() ? parseBRL(compare) : null
    if (name.trim().length < 2) return setError('Informe o nome do produto.')
    if (price_cents === null) return setError('Preço inválido. Exemplo: 129,90')
    if (compare.trim() && (compare_cents === null || compare_cents <= price_cents))
      return setError('O preço "de" precisa ser maior que o preço de venda (ou deixe em branco).')
    const parsedVariants = variants.map((v) => ({ ...v, stockN: Number(v.stock) }))
    if (parsedVariants.some((v) => !Number.isInteger(v.stockN) || v.stockN < 0)) return setError('Estoque deve ser um número inteiro (0 ou mais).')
    const combos = parsedVariants.map((v) => `${v.color.trim().toLowerCase()}|${v.size.trim().toLowerCase()}`)
    if (new Set(combos).size !== combos.length) return setError('Há variações repetidas (mesma cor e tamanho).')

    setBusy(true)
    try {
      let category_id = categoryId || null
      if (newCategory.trim()) {
        const { data, error } = await supabase.from('categories')
          .insert({ store_id: store.id, name: newCategory.trim(), slug: slugify(newCategory) || 'categoria' }).select('id').single()
        if (error) throw error
        category_id = data.id
      }
      const fields = {
        name: name.trim(), description: description.trim() || null, price_cents, compare_at_price_cents: compare_cents,
        category_id, status: published ? 'active' as const : 'draft' as const, featured,
      }
      let productId = id
      if (isNew) {
        const slug = await uniqueSlug(slugify(name) || 'produto')
        const { data, error } = await supabase.from('products').insert({ ...fields, store_id: store.id, slug }).select('id').single()
        if (error) throw error
        productId = data.id
      } else {
        const { error } = await supabase.from('products').update(fields).eq('id', id!)
        if (error) throw error
      }

      if (removedVariants.length) {
        const { error } = await supabase.from('product_variants').delete().in('id', removedVariants)
        if (error) throw error
      }
      for (const [position, v] of parsedVariants.entries()) {
        const row = { color: v.color.trim() || null, color_hex: v.color.trim() ? v.color_hex : null, size: v.size.trim() || 'Único', stock: v.stockN, position }
        const { error } = v.id
          ? await supabase.from('product_variants').update(row).eq('id', v.id)
          : await supabase.from('product_variants').insert({ ...row, store_id: store.id, product_id: productId! })
        if (error) throw error
      }

      if (removedImages.length) {
        await supabase.from('product_images').delete().in('id', removedImages.map((i) => i.id!))
        await supabase.storage.from(BUCKET).remove(removedImages.map((i) => i.path!))
      }
      for (const [position, img] of images.entries()) {
        if (img.file) {
          const path = await uploadStoreImage(store.id, `produtos/${productId}`, img.file)
          const { error } = await supabase.from('product_images').insert({ store_id: store.id, product_id: productId!, path, position, alt: name.trim() })
          if (error) throw error
        } else {
          await supabase.from('product_images').update({ position }).eq('id', img.id!)
        }
      }
      navigate('/painel/produtos')
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!id || !confirm(`Excluir "${name}"? Esta ação não pode ser desfeita.`)) return
    setBusy(true)
    const paths = images.filter((i) => i.path).map((i) => i.path!)
    const { error } = await supabase.from('products').delete().eq('id', id)
    if (error) { setBusy(false); return setError(friendlyError(error)) }
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
    navigate('/painel/produtos')
  }

  if (loading) return <p className="text-neutral-500">Carregando…</p>
  return (
    <form onSubmit={save} className="flex flex-col gap-6" noValidate>
      <h1 className="text-xl font-semibold">{isNew ? 'Novo produto' : 'Editar produto'}</h1>
      {error && <Notice tone="error">{error}</Notice>}

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Fotos</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {images.map((img, i) => (
            <div key={img.id ?? img.preview} className="relative aspect-[3/4] overflow-hidden rounded-lg bg-neutral-100">
              <img src={img.preview ?? imageUrl(img.path)} alt="" className="size-full object-cover" />
              {i === 0 && <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 text-xs text-white">Capa</span>}
              <div className="absolute inset-x-1 bottom-1 flex gap-1">
                {i > 0 && <button type="button" onClick={() => makeCover(i)} className="flex-1 rounded bg-white/90 py-1 text-xs">Capa</button>}
                <button type="button" onClick={() => removeImage(i)} aria-label="Remover foto" className="flex-1 rounded bg-white/90 py-1 text-xs text-red-700">Remover</button>
              </div>
            </div>
          ))}
          {images.length < 10 && (
            <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-center text-sm text-neutral-500">
              + Adicionar fotos
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
            </label>
          )}
        </div>
        <p className="text-xs text-neutral-500">Até 10 fotos. A primeira é a capa. Reduzimos o tamanho automaticamente.</p>
      </section>

      <section className="flex flex-col gap-4">
        <Field label="Nome do produto" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="desc" className="text-sm font-medium">Descrição</label>
          <textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={5000}
            className="rounded-lg border border-neutral-300 p-3 text-base" placeholder="Tecido, caimento, cuidados…" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preço (R$)" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="129,90" required />
          <Field label="Preço “de” (opcional)" value={compare} onChange={(e) => setCompare(e.target.value)} inputMode="decimal" placeholder="159,90" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cat" className="text-sm font-medium">Categoria</label>
            <select id="cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-11 rounded-lg border border-neutral-300 px-3 text-base">
              <option value="">Sem categoria</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <Field label="Ou crie uma nova categoria" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} maxLength={60} placeholder="Ex.: Leggings" />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Cores, tamanhos e estoque</h2>
        {variants.map((v, i) => (
          <div key={v.id ?? i} className="flex flex-col gap-2 rounded-xl border p-3">
            <div className="flex items-end gap-2">
              <input type="color" aria-label={`Cor ${i + 1}`} value={v.color_hex} onChange={(e) => setVariant(i, { color_hex: e.target.value })}
                className="h-11 w-11 shrink-0 rounded-lg border" />
              <div className="min-w-0 flex-1">
                <Field label={`Cor ${variants.length > 1 ? i + 1 : ''}`.trim()} aria-label={`Nome da cor ${i + 1}`} value={v.color}
                  onChange={(e) => setVariant(i, { color: e.target.value })} placeholder="Ex.: Marrom" maxLength={40} />
              </div>
              <button type="button" onClick={() => removeVariant(i)} aria-label={`Remover variação ${i + 1}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Tamanho" aria-label={`Tamanho ${i + 1}`} value={v.size} onChange={(e) => setVariant(i, { size: e.target.value })} maxLength={20} />
              <Field label="Estoque" aria-label={`Estoque ${i + 1}`} value={v.stock} onChange={(e) => setVariant(i, { stock: e.target.value.replace(/\D/g, '') })} inputMode="numeric" />
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => setVariants((cur) => [...cur, emptyVariant()])}>Adicionar outra cor ou tamanho</Button>
      </section>

      <section className="flex flex-col gap-3">
        <label className="flex items-center gap-2"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="size-5" /> Publicado (aparece na loja)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="size-5" /> Destaque na página inicial</label>
      </section>

      <div className="sticky bottom-0 flex gap-3 border-t bg-white py-3">
        {!isNew && <Button type="button" variant="outline" onClick={remove} disabled={busy} className="text-red-700">Excluir</Button>}
        <Button type="submit" className="flex-1" disabled={busy}>{busy ? 'Salvando…' : 'Salvar produto'}</Button>
      </div>
    </form>
  )
}
