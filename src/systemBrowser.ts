/**
 * Opening other sites from the installed app (home-screen / standalone mode).
 *
 * Inside the installed app, iOS loads an out-of-scope link in the app's own
 * window, where it can hang (e.g. a PDF never finishes loading), and swallows
 * `target="_blank"`. So the app hands external links to the system browser:
 *  - iOS 17+: the `x-safari-https://…` scheme opens the URL in Safari.
 *  - Android: an `intent://…` URL opens it in Chrome (falling back to the
 *    default browser via `S.browser_fallback_url` if Chrome is missing).
 * In a normal browser tab none of this is needed: a new tab is fine.
 */

type Env = { standalone: boolean; ios: boolean; android: boolean }

export function detectEnv(): Env {
  const nav = navigator as Navigator & { standalone?: boolean }
  const iosStandalone = nav.standalone === true
  const displayStandalone = window.matchMedia('(display-mode: standalone)').matches
  const ua = navigator.userAgent
  return {
    standalone: iosStandalone || displayStandalone,
    ios: iosStandalone || /iPad|iPhone|iPod/.test(ua),
    android: /Android/i.test(ua),
  }
}

/** URL that opens `url` in the system browser, or null when a new tab will do. */
export function systemBrowserUrl(url: string, env: Env = detectEnv()): string | null {
  if (!env.standalone || !/^https?:\/\//.test(url)) return null
  if (env.ios) return `x-safari-${url}`
  if (env.android) {
    const u = new URL(url)
    const scheme = u.protocol.replace(':', '')
    const fallback = encodeURIComponent(url)
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${fallback};end`
  }
  return null
}

/** How long the app waits for the hand-off before falling back. */
export const HANDOFF_TIMEOUT_MS = 1500

/**
 * After tapping a system-browser link: if the app is still in front after a
 * moment (e.g. iOS < 17 ignores `x-safari-`), open the URL the ordinary way.
 */
export function fallbackIfStillVisible(url: string): void {
  let left = false
  const onHide = () => {
    if (document.visibilityState === 'hidden') left = true
  }
  document.addEventListener('visibilitychange', onHide)
  window.setTimeout(() => {
    document.removeEventListener('visibilitychange', onHide)
    if (!left && document.visibilityState === 'visible') window.open(url, '_blank')
  }, HANDOFF_TIMEOUT_MS)
}
