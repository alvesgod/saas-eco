import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { friendlyError } from '@/lib/errors'
import { Notice } from '@/components/ui/notice'
import { cn } from '@/lib/utils'

type Row = Database['public']['Functions']['admin_list_stores']['Returns'][number]
type Status = Database['public']['Enums']['store_status']

export const STATUS_LABEL: Record<Status, string> = { draft: 'Rascunho', active: 'No ar', suspended: 'Suspensa', cancelled: 'Cancelada' }
const STATUS_TONE: Record<Status, string> = {
  draft: 'bg-neutral-100 text-neutral-700', active: 'bg-emerald-50 text-emerald-800',
  suspended: 'bg-amber-50 text-amber-800', cancelled: 'bg-red-50 text-red-800',
}

export function AdminStores() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [plans, setPlans] = useState<{ code: string; name: string }[]>([])
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_stores')
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) })
    setRows(data)
  }, [])
  useEffect(() => {
    void load()
    supabase.from('plans').select('code, name').order('position').then(({ data }) => setPlans(data ?? []))
  }, [load])

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (rows ?? []).filter((r) => !t || [r.name, r.slug, r.owner_email, r.owner_name].some((v) => v?.toLowerCase().includes(t)))
  }, [rows, q])

  async function setStatus(r: Row, status: Status) {
    if (status === 'suspended' && !confirm(`Suspender "${r.name}"? A loja sai do ar imediatamente.`)) return
    const { error } = await supabase.rpc('admin_set_store_status', { p_store_id: r.id, p_status: status })
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: `"${r.name}": ${STATUS_LABEL[status]}.` })
    void load()
  }
  async function setPlan(r: Row, code: string) {
    const { error } = await supabase.rpc('admin_set_store_plan', { p_store_id: r.id, p_plan_code: code })
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: `"${r.name}": plano atualizado.` })
    void load()
  }

  if (!rows) return msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : <p className="text-neutral-500">Carregando…</p>
  return (
    <div className="flex flex-col gap-4">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por loja, endereço ou dona"
        aria-label="Buscar lojas" className="h-11 rounded-lg border px-3 text-base" />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <p className="text-sm text-neutral-500">{filtered.length} loja(s)</p>
      <ul className="flex flex-col gap-3">
        {filtered.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">{r.name}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-xs', STATUS_TONE[r.status])}>{STATUS_LABEL[r.status]}</span>
              </div>
              <p className="truncate text-sm text-neutral-500">{r.slug} · {r.owner_name || 'sem nome'} · {r.owner_email}</p>
              <p className="text-xs text-neutral-500">
                {r.products} produtos · {r.orders} pedidos · desde {new Date(r.created_at).toLocaleDateString('pt-BR')}
                {r.subscription_status === 'trialing' && ' · em teste'}
              </p>
            </div>
            <div className="flex gap-2">
              <select aria-label={`Plano de ${r.name}`} value={r.plan_code ?? ''} onChange={(e) => setPlan(r, e.target.value)}
                className="h-10 rounded-lg border px-2 text-sm">
                {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
              {r.status === 'suspended' || r.status === 'cancelled'
                ? <button className="h-10 rounded-lg border px-3 text-sm" onClick={() => setStatus(r, 'active')}>Reativar</button>
                : <button className="h-10 rounded-lg border border-amber-300 px-3 text-sm text-amber-800" onClick={() => setStatus(r, 'suspended')}>Suspender</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
