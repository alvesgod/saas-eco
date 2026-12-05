import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { storeSlugFromHost } from '@/lib/tenant'
import { PlatformHome } from '@/features/auth/PlatformHome'
import { AdminLayout } from '@/features/admin/AdminLayout'
import { PainelLayout } from '@/features/painel/PainelLayout'
import { Storefront } from '@/features/loja/Storefront'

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
        <Routes>
          <Route path="/" element={<PlatformHome />} />
          <Route path="/admin/*" element={<AdminLayout />} />
          <Route path="/painel/*" element={<PainelLayout />} />
          <Route path="/loja/:slug/*" element={<Storefront />} />
          <Route path="*" element={<PlatformHome />} />
        </Routes>
      )}
    </BrowserRouter>
  )
}
