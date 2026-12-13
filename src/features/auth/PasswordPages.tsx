import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthShell } from '@/components/AuthShell'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Notice } from '@/components/ui/notice'
import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import { useAuth, FullPageLoading } from './AuthProvider'

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true); setError('')
    const email = String(new FormData(e.currentTarget).get('email')).trim()
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/nova-senha` })
    setBusy(false)
    // Mesma resposta exista ou não a conta (não revela quem é cliente)
    if (error && /rate limit/i.test(error.message)) return setError(friendlyError(error))
    setSent(true)
  }
  return (
    <AuthShell title="Recuperar senha" footer={<Link to="/entrar" className="underline">Voltar para entrar</Link>}>
      {sent ? <Notice tone="success">Se existir uma conta com esse e-mail, você receberá um link para criar nova senha.</Notice> : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="E-mail" name="email" type="email" autoComplete="email" inputMode="email" required />
          <Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar link'}</Button>
        </form>
      )}
    </AuthShell>
  )
}

export function NewPasswordPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (loading) return <FullPageLoading />
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    if (password.length < 8) return setError('A senha precisa ter pelo menos 8 caracteres.')
    setBusy(true); setError('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setError(friendlyError(error))
    navigate('/painel', { replace: true })
  }
  return (
    <AuthShell title="Nova senha">
      {!session ? <Notice tone="error">Link inválido ou expirado. <Link to="/recuperar-senha" className="underline">Peça um novo</Link>.</Notice> : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="Nova senha" name="password" type="password" autoComplete="new-password" hint="Mínimo de 8 caracteres." required />
          <Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</Button>
        </form>
      )}
    </AuthShell>
  )
}
