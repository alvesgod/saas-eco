import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { formatBRL, parseBRL } from '@/lib/money'
import { friendlyError } from '@/lib/errors'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'

type Impl = Database['public']['Tables']['implementation_requests']['Row']
type ImplStatus = Database['public']['Enums']['implementation_status']
const LABEL: Record<ImplStatus, string> = {
  lead: 'Contato', proposal: 'Proposta enviada', in_progress: 'Em andamento', delivered: 'Entregue', cancelled: 'Cancelada',
}

export function AdminImplementations() {
  const [items, setItems] = useState<Impl[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('implementation_requests').select('*').order('created_at', { ascending: false })
    if (error) setError(friendlyError(error)); else setItems(data)
  }, [])
  useEffect(() => { void load() }, [load])

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const price = String(f.get('price') || '').trim()
    const price_cents = price ? parseBRL(price) : null
    if (price && price_cents === null) return setError('Valor inválido. Use por exemplo 350,00.')
    const { error } = await supabase.from('implementation_requests').insert({
      contact_name: String(f.get('name')).trim(),
      contact_phone: String(f.get('phone') || '').trim() || null,
      contact_email: String(f.get('email') || '').trim() || null,
      price_cents, notes: String(f.get('notes') || '').trim() || null,
    })
    if (error) return setError(friendlyError(error))
    setError(''); setOpen(false); void load()
  }
  async function setStatus(i: Impl, status: ImplStatus) {
    const { error } = await supabase.from('implementation_requests').update({ status }).eq('id', i.id)
    if (error) setError(friendlyError(error)); else void load()
  }

  if (!items) return error ? <Notice tone="error">{error}</Notice> : <p className="text-neutral-500">Carregando…</p>
  const total = items.filter((i) => i.status === 'delivered').reduce((s, i) => s + (i.price_cents ?? 0), 0)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">{items.length} registro(s) · {formatBRL(total)} entregues</p>
        <Button onClick={() => setOpen((v) => !v)}>{open ? 'Fechar' : 'Nova implantação'}</Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {open && (
        <form onSubmit={add} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
          <Field label="Nome da cliente" name="name" required />
          <Field label="WhatsApp" name="phone" inputMode="tel" />
          <Field label="E-mail" name="email" type="email" />
          <Field label="Valor combinado (R$)" name="price" inputMode="decimal" placeholder="350,00" />
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="impl-notes" className="text-sm font-medium">Observações</label>
            <textarea id="impl-notes" name="notes" rows={3} className="rounded-lg border p-3 text-base" />
          </div>
          <Button type="submit" className="sm:col-span-2">Salvar</Button>
        </form>
      )}
      <ul className="flex flex-col gap-3">
        {items.map((i) => (
          <li key={i.id} className="flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{i.contact_name} {i.price_cents != null && <span className="text-neutral-500">· {formatBRL(i.price_cents)}</span>}</p>
              <p className="text-sm text-neutral-500">{[i.contact_phone, i.contact_email].filter(Boolean).join(' · ') || 'sem contato'}</p>
              {i.notes && <p className="mt-1 text-sm">{i.notes}</p>}
            </div>
            <select aria-label={`Andamento de ${i.contact_name}`} value={i.status} onChange={(e) => setStatus(i, e.target.value as ImplStatus)}
              className="h-10 rounded-lg border px-2 text-sm">
              {Object.entries(LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </div>
  )
}
