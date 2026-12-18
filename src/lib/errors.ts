// Traduz erros técnicos do Supabase para mensagens simples. Nunca mostra detalhes internos.
const MAP: Array<[RegExp, string]> = [
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Confirme seu e-mail antes de entrar. Procure a mensagem na sua caixa de entrada.'],
  [/user already registered/i, 'Já existe uma conta com esse e-mail. Tente entrar ou recuperar a senha.'],
  [/password should be at least/i, 'A senha precisa ter pelo menos 8 caracteres.'],
  [/rate limit|too many requests/i, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'],
  [/stores_slug_key|duplicate key.*slug/i, 'Esse endereço já está em uso. Escolha outro.'],
  [/limite de lojas/i, 'Você atingiu o limite de lojas por conta.'],
  [/failed to fetch|network/i, 'Sem conexão. Verifique sua internet.'],
]

export function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : String(err)
  // Mensagens de regra de negócio vindas do banco (raise ... errcode P0001) já são escritas para a cliente
  if (typeof err === 'object' && err && 'code' in err && (err as { code: unknown }).code === 'P0001') return msg
  for (const [re, text] of MAP) if (re.test(msg)) return text
  return 'Algo deu errado. Tente de novo em instantes.'
}
