import { describe, it, expect, afterEach, vi } from 'vitest'
import { installIosViewportFix, readViewport } from './iosViewportFix'

/** jsdom has no layout: fake the three inputs the fix reads. */
function fakeDevice(opts: { standalone?: boolean; screen: number; layout: number; insetTop: number }) {
  Object.defineProperty(navigator, 'standalone', { value: opts.standalone, configurable: true })
  Object.defineProperty(window.screen, 'height', { value: opts.screen, configurable: true })
  Object.defineProperty(window.screen, 'width', { value: 390, configurable: true })
  Object.defineProperty(document.documentElement, 'clientHeight', {
    value: opts.layout,
    configurable: true,
  })
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('portrait'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  // The inset probe is the only element this module styles with padding.
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    () => ({ paddingTop: `${opts.insetTop}px`, paddingBottom: '34px' }) as CSSStyleDeclaration,
  )
}

const applied = () => document.documentElement.style.getPropertyValue('--ios-height-fix')

describe('iOS standalone viewport fix', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.documentElement.style.removeProperty('--ios-height-fix')
  })

  it('adds the missing height when the layout is short by the status-bar inset', () => {
    fakeDevice({ standalone: true, screen: 844, layout: 797, insetTop: 47 })
    expect(readViewport().fix).toBe(47)
    installIosViewportFix()
    expect(applied()).toBe('47px')
  })

  it('leaves a full-height viewport alone', () => {
    fakeDevice({ standalone: true, screen: 844, layout: 844, insetTop: 47 })
    installIosViewportFix()
    expect(applied()).toBe('0px')
  })

  it('ignores a shortfall that is not the status-bar inset (e.g. iPad split view)', () => {
    fakeDevice({ standalone: true, screen: 1180, layout: 700, insetTop: 24 })
    expect(readViewport().fix).toBe(0)
  })

  it('does nothing outside an installed iOS web app', () => {
    fakeDevice({ standalone: undefined, screen: 844, layout: 797, insetTop: 47 })
    installIosViewportFix()
    expect(applied()).toBe('')
  })
})
