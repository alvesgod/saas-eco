import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success'; children: ReactNode }) {
  const tones = { info: 'bg-neutral-100 text-neutral-800', error: 'bg-red-50 text-red-800', success: 'bg-emerald-50 text-emerald-800' }
  return <div role={tone === 'error' ? 'alert' : 'status'} className={cn('rounded-lg p-3 text-sm', tones[tone])}>{children}</div>
}
