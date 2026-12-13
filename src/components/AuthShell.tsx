import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-5 py-10">
      <Link to="/" className="text-lg font-semibold tracking-tight">LojaFácil</Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-neutral-600">{subtitle}</p>}
      </div>
      {children}
      {footer && <div className="text-sm text-neutral-600">{footer}</div>}
    </main>
  )
}
