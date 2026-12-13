import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { formatBRL } from '@/lib/money'
import { Notice } from '@/components/ui/notice'

type Metrics = {
  users: number; stores_total: number; stores_by_status: Record<string, number>; subs_by_status: Record<string, number>
  mrr_cents: number; orders_total: number; orders_paid_cents: number; implementations_open: number
}

export function AdminOverview() {
  const [m, setM] = useState<Metrics | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    supabase.rpc('admin_metrics').then(({ data, error }) => (error ? setError(true) : setM(data as Metrics)))
  }, [])
  if (error) return <Notice tone="error">Não foi possível carregar os indicadores.</Notice>
  if (!m) return <p className="text-neutral-500">Carregando…</p>
  const s = m.stores_by_status, sub = m.subs_by_status
  const cards: Array<[string, string, string?]> = [
    ['Receita mensal (assinaturas ativas)', formatBRL(m.mrr_cents)],
    ['Lojas no ar', String(s.active ?? 0), `${m.stores_total} no total · ${s.draft ?? 0} em rascunho · ${s.suspended ?? 0} suspensas`],
    ['Pessoas cadastradas', String(m.users)],
    ['Assinaturas', String(sub.active ?? 0) + ' pagantes', `${sub.trialing ?? 0} em teste · ${sub.past_due ?? 0} em atraso`],
    ['Pedidos (todas as lojas)', String(m.orders_total), `${formatBRL(m.orders_paid_cents)} vendidos pelas lojistas`],
    ['Implantações em aberto', String(m.implementations_open)],
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map(([label, value, sub]) => (
        <div key={label} className="rounded-xl border p-4">
          <p className="text-sm text-neutral-500">{label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          {sub && <p className="mt-1 text-xs text-neutral-500">{sub}</p>}
        </div>
      ))}
    </div>
  )
}
