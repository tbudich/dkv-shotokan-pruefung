import { describe, it, expect, vi, afterEach } from 'vitest'
import { fallbackIfStillVisible, HANDOFF_TIMEOUT_MS, systemBrowserUrl } from './systemBrowser'

const PDF = 'https://www.karate.de/docs/PO-Shotokan.pdf?x=1'
const env = (over: Partial<{ standalone: boolean; ios: boolean; android: boolean }>) => ({
  standalone: false,
  ios: false,
  android: false,
  ...over,
})

describe('systemBrowserUrl', () => {
  it('uses a normal new tab outside the installed app', () => {
    expect(systemBrowserUrl(PDF, env({ ios: true }))).toBeNull()
    expect(systemBrowserUrl(PDF, env({ android: true }))).toBeNull()
  })

  it('hands off to Safari in the installed iOS app', () => {
    expect(systemBrowserUrl(PDF, env({ standalone: true, ios: true }))).toBe(`x-safari-${PDF}`)
  })

  it('hands off to Chrome (with browser fallback) in the installed Android app', () => {
    const url = systemBrowserUrl(PDF, env({ standalone: true, android: true }))!
    expect(url).toMatch(/^intent:\/\/www\.karate\.de\/docs\/PO-Shotokan\.pdf\?x=1#Intent;/)
    expect(url).toContain('scheme=https;package=com.android.chrome;')
    expect(url).toContain(`S.browser_fallback_url=${encodeURIComponent(PDF)};end`)
  })

  it('leaves non-http links alone', () => {
    expect(systemBrowserUrl('mailto:a@b.c', env({ standalone: true, ios: true }))).toBeNull()
  })
})

describe('fallbackIfStillVisible', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('opens the plain URL when the app stays in front', () => {
    vi.useFakeTimers()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    fallbackIfStillVisible(PDF)
    vi.advanceTimersByTime(HANDOFF_TIMEOUT_MS)
    expect(open).toHaveBeenCalledWith(PDF, '_blank')
  })

  it('does nothing once the system browser took over', () => {
    vi.useFakeTimers()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const vis = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    fallbackIfStillVisible(PDF)
    vis.mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    vis.mockReturnValue('visible') // back in the app later
    vi.advanceTimersByTime(HANDOFF_TIMEOUT_MS)
    expect(open).not.toHaveBeenCalled()
  })
})
