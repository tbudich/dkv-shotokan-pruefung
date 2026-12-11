/**
 * Installed iOS web apps with a translucent status bar (see the
 * `black-translucent` meta in index.html) can lay the page out against a
 * viewport that is short by exactly the status-bar inset: the page starts at
 * the very top of the screen but ends that many points above the bottom,
 * leaving a dead strip of page background under the tab bar.
 *
 * This measures the shortfall and publishes it as `--ios-height-fix` on
 * <html>; theme.css adds it to the document height. The fix only applies when
 * the missing height matches the top inset, so correct viewports (other iOS
 * versions, iPad multitasking, every other platform) are left alone.
 */

export interface ViewportInfo {
  standalone: boolean
  /** Screen height in the current orientation (CSS px). */
  screen: number
  /** Layout viewport height the page is laid out against (CSS px). */
  layout: number
  insetTop: number
  insetBottom: number
  /** Height added to the document by the fix (CSS px). */
  fix: number
}

let probe: HTMLDivElement | null = null

function insets(): { top: number; bottom: number } {
  if (!probe) {
    probe = document.createElement('div')
    probe.style.cssText =
      'position:absolute;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'
    document.documentElement.appendChild(probe)
  }
  const cs = getComputedStyle(probe)
  return { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 }
}

export function readViewport(): ViewportInfo {
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  const portrait = window.matchMedia('(orientation: portrait)').matches
  const { width, height } = window.screen
  const screen = portrait ? Math.max(width, height) : Math.min(width, height)
  const layout = document.documentElement.clientHeight
  const { top, bottom } = insets()
  const missing = screen - layout
  const fix = standalone && top > 0 && Math.abs(missing - top) <= 1 ? missing : 0
  return { standalone, screen, layout, insetTop: top, insetBottom: bottom, fix }
}

export function installIosViewportFix(): void {
  // `navigator.standalone` only exists on iOS; nothing to do anywhere else.
  if ((navigator as Navigator & { standalone?: boolean }).standalone !== true) return
  const sync = () => {
    document.documentElement.style.setProperty('--ios-height-fix', `${readViewport().fix}px`)
  }
  sync()
  window.addEventListener('resize', sync)
  window.addEventListener('orientationchange', sync)
  window.addEventListener('pageshow', sync)
}
