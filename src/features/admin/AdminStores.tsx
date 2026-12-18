import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { friendlyError } from '@/lib/errors'
import { Notice } from '@/components/ui/notice'
import { cn } from '@/lib/utils'
import { ADMIN_STORE_KEY } from '@/features/painel/useMyStores'

type Sub = Database['public']['Enums']['subscription_status']
const SUB_LABEL: Record<Sub, string> = { trialing: 'Mês grátis/teste', active: 'Em dia', past_due: 'Atrasada', cancelled: 'Cancelada' }
const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—')

/** Data a cobrar: fim do teste (se em teste) ou fim do período pago. */
function dueOf(r: Row) { return r.subscription_status === 'trialing' ? r.trial_ends_at : r.current_period_end }
function isLate(r: Row) { const d = dueOf(r); return !!d && r.subscription_status !== 'cancelled' && new Date(d) < new Date() }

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

  function openStore(r: Row) {
    sessionStorage.setItem(ADMIN_STORE_KEY, r.id)
    window.location.assign('/painel')
  }
  async function pay(r: Row) {
    const m = prompt(`Pagamento recebido de "${r.name}". Quantos meses ele cobre?`, '1')
    if (!m) return
    const { data, error } = await supabase.rpc('admin_register_payment', { p_store_id: r.id, p_months: Number(m) })
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: `"${r.name}": pago. Próximo vencimento ${fmt(data)}.` })
    void load()
  }
  async function setSub(r: Row, status: Sub) {
    let due: string | null = null
    if (status === 'trialing') {
      due = prompt('Grátis até (AAAA-MM-DD)?', new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10))
      if (!due) return
    }
    const { error } = await supabase.rpc('admin_set_subscription', { p_store_id: r.id, p_status: status, p_due: due ?? undefined })
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: `"${r.name}": ${SUB_LABEL[status]}.` })
    void load()
  }
  function chargeLink(r: Row) {
    const msg = `Oi! Aqui é da LojaFácil 😊 A mensalidade da sua loja "${r.name}" (${brl(r.plan_price_cents ?? 0)}) vence em ${fmt(dueOf(r))}. ` +
      `Posso te mandar o Pix?`
    return `https://wa.me/55${(r.store_whatsapp ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`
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
              </p>
              <p className={cn('text-xs', isLate(r) ? 'font-medium text-red-700' : 'text-neutral-600')}>
                Mensalidade {brl(r.plan_price_cents ?? 0)} · {r.subscription_status ? SUB_LABEL[r.subscription_status] : 'sem assinatura'}
                {' · '}vence {fmt(dueOf(r))}{isLate(r) && ' · VENCIDA'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                <button className="rounded-lg border px-2 py-1" onClick={() => openStore(r)}>Acessar loja</button>
                <button className="rounded-lg border border-emerald-300 px-2 py-1 text-emerald-800" onClick={() => pay(r)}>Registrar pagamento</button>
                {r.store_whatsapp && <a className="rounded-lg border px-2 py-1" href={chargeLink(r)} target="_blank" rel="noreferrer">Cobrar no WhatsApp</a>}
                <select aria-label={`Assinatura de ${r.name}`} value="" onChange={(e) => e.target.value && setSub(r, e.target.value as Sub)}
                  className="rounded-lg border px-2 py-1">
                  <option value="">Mudar assinatura…</option>
                  <option value="trialing">Dar período grátis</option>
                  <option value="past_due">Marcar atrasada</option>
                  <option value="cancelled">Cancelar assinatura</option>
                </select>
              </div>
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
