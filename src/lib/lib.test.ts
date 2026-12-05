import { describe, expect, it } from 'vitest'
import { formatBRL, parseBRL } from './money'
import { isValidSlug, storeSlugFromHost } from './tenant'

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
