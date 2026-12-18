import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { defaultPolicy, POLICY_SLUGS } from '@/features/loja/policies'
import type { PublicStore } from '@/features/loja/data'
import { useStore } from './StoreContext'

type Kind = 'returns' | 'shipping' | 'about'
type Row = { id?: string; kind: Kind; slug: string; title: string; content: string; published: boolean }
const INFO: Record<Kind, string> = {
  returns: 'Obrigatória por lei. Enquanto você não publicar a sua, a loja mostra este modelo-padrão.',
  shipping: 'Enquanto você não publicar a sua, a loja mostra este modelo-padrão, montado com suas configurações de entrega.',
  about: 'Conte a história da sua marca. Aparece no rodapé quando publicada.',
}

export function Pages() {
  const { store } = useStore()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('stores').select('name, settings').eq('id', store.id).single(),
      supabase.from('store_pages').select('id, kind, slug, title, content, published').eq('store_id', store.id),
    ]).then(([s, p]) => {
      const pub = { name: s.data?.name ?? store.name, settings: s.data?.settings ?? {} } as unknown as PublicStore
      const existing = (p.data ?? []) as Row[]
      setRows((['returns', 'shipping', 'about'] as Kind[]).map((k) => existing.find((e) => e.kind === k) ?? { ...defaultPolicy(k, pub), kind: k, published: false }))
    })
  }, [store.id, store.name])

  async function save(r: Row, published: boolean) {
    setBusy(r.kind); setMsg(null)
    const row = { store_id: store.id, kind: r.kind, slug: POLICY_SLUGS[r.kind], title: r.title.trim().slice(0, 120), content: r.content.slice(0, 50000), published }
    const { data, error } = await supabase.from('store_pages').upsert(row, { onConflict: 'store_id,slug' }).select('id').single()
    setBusy('')
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) })
    setRows((cur) => cur!.map((x) => (x.kind === r.kind ? { ...x, id: data.id, published } : x)))
    setMsg({ tone: 'success', text: published ? `"${r.title}" publicada na loja.` : `"${r.title}" salva como rascunho.` })
  }

  if (!rows) return <p className="text-neutral-500">Carregando…</p>
  return (
    <div className="flex flex-col gap-6">
      <Notice>Os textos já vêm prontos seguindo o Código de Defesa do Consumidor. Revise, ajuste ao seu jeito e publique.</Notice>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {rows.map((r) => (
        <section key={r.kind} className="flex flex-col gap-3 rounded-2xl border p-4">
          <div className="flex items-center justify-between gap-3">
            <input aria-label="Título" className="h-10 flex-1 rounded-lg border border-neutral-300 px-3 font-medium" value={r.title}
              onChange={(e) => setRows((cur) => cur!.map((x) => (x.kind === r.kind ? { ...x, title: e.target.value } : x)))} />
            <span className={r.published ? 'text-xs text-emerald-700' : 'text-xs text-neutral-500'}>{r.published ? 'Publicada' : 'Não publicada'}</span>
          </div>
          <p className="text-sm text-neutral-500">{INFO[r.kind]}</p>
          <textarea aria-label={`Texto de ${r.title}`} className="min-h-56 rounded-lg border border-neutral-300 p-3 text-base leading-relaxed" value={r.content}
            onChange={(e) => setRows((cur) => cur!.map((x) => (x.kind === r.kind ? { ...x, content: e.target.value } : x)))} />
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy === r.kind || !r.title.trim()} onClick={() => save(r, true)}>{r.published ? 'Salvar' : 'Salvar e publicar'}</Button>
            {r.published && <Button variant="outline" disabled={busy === r.kind} onClick={() => save(r, false)}>Despublicar</Button>}
          </div>
        </section>
      ))}
    </div>
  )
}
