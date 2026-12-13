import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { storeSlugFromHost } from '@/lib/tenant'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { PlatformHome } from '@/features/auth/PlatformHome'
import { LoginPage } from '@/features/auth/LoginPage'
import { SignupPage } from '@/features/auth/SignupPage'
import { ForgotPasswordPage, NewPasswordPage } from '@/features/auth/PasswordPages'
import { AdminLayout } from '@/features/admin/AdminLayout'
import { PainelLayout } from '@/features/painel/PainelLayout'
import { Storefront } from '@/features/loja/Storefront'
import { TermsPage } from '@/features/legal/TermsPage'
import { PrivacyPage } from '@/features/legal/PrivacyPage'

// Três ambientes num único app:
//  /admin/*  -> painel da plataforma (dona do LojaFácil)
//  /painel/* -> painel da lojista
//  loja pública -> subdomínio {slug}.dominio ou /loja/{slug}
export function App() {
  const hostSlug = storeSlugFromHost(window.location.hostname, import.meta.env.VITE_ROOT_DOMAIN ?? '')

  return (
    <BrowserRouter>
      {hostSlug ? (
        <Routes>
          <Route path="/*" element={<Storefront slug={hostSlug} />} />
        </Routes>
      ) : (
        <AuthProvider>
          <Routes>
            <Route path="/" element={<PlatformHome />} />
            <Route path="/entrar" element={<LoginPage />} />
            <Route path="/cadastro" element={<SignupPage />} />
            <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
            <Route path="/nova-senha" element={<NewPasswordPage />} />
            <Route path="/termos" element={<TermsPage />} />
            <Route path="/privacidade" element={<PrivacyPage />} />
            <Route path="/admin/*" element={<AdminLayout />} />
            <Route path="/painel/*" element={<PainelLayout />} />
            <Route path="/loja/:slug/*" element={<Storefront />} />
            <Route path="*" element={<PlatformHome />} />
          </Routes>
        </AuthProvider>
      )}
    </BrowserRouter>
  )
}
