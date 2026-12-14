import { describe, expect, it } from 'vitest'
import { formatBRL, parseBRL } from './money'
import { isValidSlug, storeSlugFromHost, storeUrl } from './tenant'

describe('tenant', () => {
  const root = 'lojafacil.com.br'
  it('resolve a loja pelo subdomínio', () => {
    expect(storeSlugFromHost('olli.lojafacil.com.br', root)).toBe('olli')
    expect(storeSlugFromHost('OLLI.LojaFacil.com.br:443', root)).toBe('olli')
  })
  it('ignora domínio raiz, reservados e domínios estranhos', () => {
    expect(storeSlugFromHost('lojafacil.com.br', root)).toBeNull()
    expect(storeSlugFromHost('www.lojafacil.com.br', root)).toBeNull()
    expect(storeSlugFromHost('admin.lojafacil.com.br', root)).toBeNull()
    expect(storeSlugFromHost('a.b.lojafacil.com.br', root)).toBeNull()
    expect(storeSlugFromHost('olli.lojafacil.com.br.evil.com', root)).toBeNull()
    expect(storeSlugFromHost('localhost', root)).toBeNull()
  })
  it('valida endereços iguais ao banco', () => {
    expect(isValidSlug('olli')).toBe(true)
    expect(isValidSlug('-olli')).toBe(false)
    expect(isValidSlug('ol')).toBe(false)
    expect(isValidSlug('loja')).toBe(false)
  })
})

describe('money', () => {
  it('formata e converte centavos', () => {
    expect(formatBRL(12990).replace(/\s/g, ' ')).toBe('R$ 129,90')
    expect(parseBRL('129,90')).toBe(12990)
    expect(parseBRL('R$ 1.299,90')).toBe(129990)
    expect(parseBRL('abc')).toBeNull()
    expect(parseBRL('1,999')).toBeNull()
  })
})

import { slugify } from './slug'
import { safeRedirect } from '@/features/auth/AuthProvider'
import { signupSchema } from '@/features/auth/SignupPage'

describe('cadastro', () => {
  it('gera endereço a partir do nome', () => {
    expect(slugify('Moda Fitness da Gabi!')).toBe('moda-fitness-da-gabi')
    expect(slugify('  OLLI  ')).toBe('olli')
    expect(slugify('Açaí & Cia')).toBe('acai-cia')
  })
  it('não redireciona para site externo após login', () => {
    expect(safeRedirect('/painel/produtos')).toBe('/painel/produtos')
    expect(safeRedirect('//evil.com')).toBe('/painel')
    expect(safeRedirect('https://evil.com')).toBe('/painel')
    expect(safeRedirect('/\\evil.com')).toBe('/painel')
    expect(safeRedirect(null)).toBe('/painel')
  })
  it('valida o formulário de cadastro', () => {
    expect(signupSchema.safeParse({ fullName: 'Gabi', email: 'g@x.com', password: '12345678', terms: 'on' }).success).toBe(true)
    expect(signupSchema.safeParse({ fullName: 'Gabi', email: 'g@x.com', password: '123', terms: 'on' }).success).toBe(false)
    expect(signupSchema.safeParse({ fullName: 'Gabi', email: 'g@x.com', password: '12345678' }).success).toBe(false)
  })
})

describe('endereço da loja', () => {
  it('usa subdomínio com domínio próprio e /loja/ sem domínio', () => {
    expect(storeUrl('olli', 'lojafacil.com.br', 'https://x')).toBe('https://olli.lojafacil.com.br')
    expect(storeUrl('olli', '', 'https://lojafacil-saas.netlify.app/')).toBe('https://lojafacil-saas.netlify.app/loja/olli')
  })
  it('sem domínio próprio nenhum endereço do Netlify vira loja', () => {
    expect(storeSlugFromHost('lojafacil-saas.netlify.app', '')).toBeNull()
  })
})

import { whatsappLink, normalizeSearch } from '@/features/loja/data'
import { normalizeInstagram, onlyDigits } from '@/features/painel/StoreSettings'

describe('loja pública', () => {
  it('monta link do WhatsApp com DDI do Brasil', () => {
    expect(whatsappLink('62999998888', 'Oi!')).toBe('https://wa.me/5562999998888?text=Oi!')
    expect(whatsappLink('5562999998888', 'a b')).toBe('https://wa.me/5562999998888?text=a%20b')
  })
  it('busca ignora acentos e maiúsculas', () => {
    expect(normalizeSearch('Calça Térmica')).toBe('calca termica')
  })
  it('normaliza Instagram e telefone', () => {
    expect(normalizeInstagram('https://www.instagram.com/olli.fit/')).toBe('olli.fit')
    expect(normalizeInstagram('@olli.fit')).toBe('olli.fit')
    expect(onlyDigits('(62) 99999-8888')).toBe('62999998888')
  })
})
