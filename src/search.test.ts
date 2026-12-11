import { describe, it, expect } from 'vitest'
import { normalizeSearch } from './search'

describe('normalizeSearch', () => {
  it('treats hyphens and spaces as the same separator', () => {
    expect(normalizeSearch('Mae-Geri')).toBe('mae geri')
    expect(normalizeSearch('  mae   geri ')).toBe('mae geri')
    expect(normalizeSearch('Jiyu-Ippon-Kumite')).toBe('jiyu ippon kumite')
  })

  it('keeps umlauts and other characters', () => {
    expect(normalizeSearch('Gürtel (re/li)')).toBe('gürtel (re/li)')
  })
})
