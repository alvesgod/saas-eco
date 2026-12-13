import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthShell } from '@/components/AuthShell'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { safeRedirect } from './AuthProvider'

export function LoginPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true); setError('')
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')).trim(), password: String(form.get('password')),
    })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    navigate(safeRedirect(params.get('voltar')), { replace: true })
  }

  return (
    <AuthShell title="Entrar" subtitle="Acesse o painel da sua loja."
      footer={<>Ainda não tem loja? <Link to="/cadastro" className="font-medium text-neutral-900 underline">Criar conta grátis</Link></>}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {params.get('confirmado') && <Notice tone="success">E-mail confirmado! Agora é só entrar.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="E-mail" name="email" type="email" autoComplete="email" inputMode="email" required />
        <Field label="Senha" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button>
        <Link to="/recuperar-senha" className="text-sm text-neutral-600 underline">Esqueci minha senha</Link>
      </form>
    </AuthShell>
  )
}
