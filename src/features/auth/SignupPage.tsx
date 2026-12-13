import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { AuthShell } from '@/components/AuthShell'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { TERMOS_VERSAO } from '@/config/empresa'

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Informe seu nome.').max(120),
  email: z.string().trim().email('E-mail inválido.'),
  password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(72),
  terms: z.literal('on', { error: 'É preciso aceitar os termos para continuar.' }),
})

export function SignupPage() {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const parsed = signupSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)))
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])))
      return
    }
    setErrors({}); setError(''); setBusy(true)
    const { fullName, email, password } = parsed.data
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: fullName, terms_version: TERMOS_VERSAO }, emailRedirectTo: `${window.location.origin}/painel` },
    })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    // Sem confirmação de e-mail ativa, a sessão já vem pronta
    if (data.session) window.location.assign('/painel')
    else setSentTo(email)
  }

  if (sentTo) {
    return (
      <AuthShell title="Confira seu e-mail" subtitle={`Enviamos um link de confirmação para ${sentTo}.`}
        footer={<>Já confirmou? <Link to="/entrar" className="font-medium text-neutral-900 underline">Entrar</Link></>}>
        <Notice>Não chegou? Veja a caixa de spam ou promoções.</Notice>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Crie sua loja grátis" subtitle="Em poucos minutos sua loja estará pronta."
      footer={<>Já tem conta? <Link to="/entrar" className="font-medium text-neutral-900 underline">Entrar</Link></>}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Seu nome" name="fullName" autoComplete="name" error={errors.fullName} required />
        <Field label="E-mail" name="email" type="email" autoComplete="email" inputMode="email" error={errors.email} required />
        <Field label="Senha" name="password" type="password" autoComplete="new-password" error={errors.password}
          hint="Mínimo de 8 caracteres." required />
        <label className="flex items-start gap-2 text-sm text-neutral-700">
          <input type="checkbox" name="terms" className="mt-0.5 size-4" />
          <span>Li e aceito os <Link to="/termos" target="_blank" className="underline">Termos de Uso</Link> e a{' '}
            <Link to="/privacidade" target="_blank" className="underline">Política de Privacidade</Link>.</span>
        </label>
        {errors.terms && <p className="text-sm text-red-600" role="alert">{errors.terms}</p>}
        <Button type="submit" disabled={busy}>{busy ? 'Criando conta…' : 'Criar conta'}</Button>
      </form>
    </AuthShell>
  )
}
