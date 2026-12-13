import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { EMPRESA, TERMOS_VERSAO } from '@/config/empresa'

export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  const [y, m, d] = TERMOS_VERSAO.split('-')
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <Link to="/" className="text-lg font-semibold tracking-tight">{EMPRESA.marca}</Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-neutral-500">Versão vigente desde {d}/{m}/{y}</p>
      <div className="mt-8 flex flex-col gap-6 leading-relaxed text-neutral-800 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
        {children}
      </div>
    </main>
  )
}

export function Sec({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return <section className="flex flex-col gap-2"><h2>{n}. {title}</h2>{children}</section>
}
