import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { supabase } from '@/lib/supabase'
import { storeUrl } from '@/lib/tenant'
import { friendlyError } from '@/lib/errors'
import { isValidSlug, slugify } from '@/lib/slug'
import { cn } from '@/lib/utils'
import { EMPRESA } from '@/config/empresa'

type Template = { code: string; name: string; description: string | null; default_theme: Record<string, string> }
type SlugState = 'idle' | 'checking' | 'ok' | 'taken' | 'invalid'

const ROOT = import.meta.env.VITE_ROOT_DOMAIN ?? ''

export function NewStoreWizard({ onCreated }: { onCreated: () => void }) {
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [slugState, setSlugState] = useState<SlugState>('idle')
  const [templates, setTemplates] = useState<Template[]>([])
  const [template, setTemplate] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (!slugEdited) setSlug(slugify(name)) }, [name, slugEdited])

  // Verifica disponibilidade do endereço enquanto digita (com atraso para não sobrecarregar)
  useEffect(() => {
    if (!slug) return setSlugState('idle')
    if (!isValidSlug(slug)) return setSlugState('invalid')
    setSlugState('checking')
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('is_slug_available', { p_slug: slug })
      setSlugState(data ? 'ok' : 'taken')
    }, 400)
    return () => clearTimeout(t)
  }, [slug])

  useEffect(() => {
    supabase.from('templates').select('code, name, description, default_theme').order('position')
      .then(({ data }) => {
        const list = (data ?? []) as Template[]
        setTemplates(list)
        if (list[0]) setTemplate((t) => t || list[0].code)
      })
  }, [])

  async function create(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = await supabase.rpc('create_store', { p_name: name.trim(), p_slug: slug, p_template_code: template })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    onCreated()
  }

  const slugMsg: Record<SlugState, string | undefined> = {
    idle: undefined, checking: 'Verificando…', ok: 'Endereço disponível ✓',
    taken: undefined, invalid: undefined,
  }
  const slugErr = slugState === 'taken' ? 'Esse endereço já está em uso.'
    : slugState === 'invalid' ? 'Use de 3 a 40 letras minúsculas, números ou hífen.' : undefined

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-5 py-10">
      <p className="text-sm text-neutral-500">Passo {step} de 2</p>
      {step === 1 ? (
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); if (slugState === 'ok' && name.trim().length >= 2) setStep(2) }}>
          <h1 className="text-2xl font-semibold tracking-tight">Como sua loja se chama?</h1>
          <Field label="Nome da loja" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus required />
          <Field label="Endereço da loja" value={slug} maxLength={40}
            onChange={(e) => { setSlugEdited(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')) }}
            error={slugErr} hint={slugMsg[slugState] ?? storeUrl(slug || 'sualoja', ROOT, window.location.origin).replace(/^https?:\/\//, '')} />
          <Button type="submit" disabled={slugState !== 'ok' || name.trim().length < 2}>Continuar</Button>
        </form>
      ) : (
        <form className="flex flex-col gap-5" onSubmit={create}>
          <h1 className="text-2xl font-semibold tracking-tight">Escolha o estilo da loja</h1>
          <p className="-mt-3 text-neutral-600">Você poderá mudar cores, logo e o modelo depois.</p>
          {error && <Notice tone="error">{error}</Notice>}
          <div role="radiogroup" className="grid grid-cols-2 gap-3">
            {templates.map((t) => (
              <button type="button" role="radio" aria-checked={template === t.code} key={t.code} onClick={() => setTemplate(t.code)}
                className={cn('flex flex-col gap-2 rounded-xl border p-3 text-left transition', template === t.code ? 'border-neutral-900 ring-2 ring-neutral-900' : 'border-neutral-200')}>
                <span className="flex h-16 overflow-hidden rounded-lg" aria-hidden>
                  <span className="flex-1" style={{ background: t.default_theme.primary }} />
                  <span className="flex-1" style={{ background: t.default_theme.secondary }} />
                  <span className="w-4" style={{ background: t.default_theme.accent }} />
                </span>
                <span className="font-medium">{t.name}</span>
                <span className="text-xs text-neutral-500">{t.description}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>Voltar</Button>
            <Button type="submit" className="flex-1" disabled={busy || !template}>{busy ? 'Criando…' : 'Criar minha loja'}</Button>
          </div>
        </form>
      )}
      {EMPRESA.whatsappContato && (
        <p className="text-center text-sm text-neutral-500">
          Prefere que a gente monte para você?{' '}
          <a className="font-medium text-neutral-900 underline" target="_blank" rel="noreferrer"
            href={`https://wa.me/55${EMPRESA.whatsappContato}?text=${encodeURIComponent('Oi! Quero que vocês montem minha loja na LojaFácil.')}`}>Fale com a gente no WhatsApp</a>
        </p>
      )}
    </main>
  )
}
