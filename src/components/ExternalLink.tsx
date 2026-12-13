import type { AnchorHTMLAttributes } from 'react'
import { isStandalone } from '../useInstallPrompt'

/**
 * Link to another site. In a normal browser it opens a new tab. In the installed
 * app (standalone) it is a plain link instead: iOS home-screen apps often swallow
 * `target="_blank"` taps, while a plain out-of-scope link opens reliably in an
 * in-app browser sheet (iOS) / Custom Tab (Android) on top of the app.
 */
export function ExternalLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const newTab = !isStandalone()
  return (
    <a
      {...props}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
    />
  )
}
