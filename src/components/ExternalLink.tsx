import type { AnchorHTMLAttributes } from 'react'
import { fallbackIfStillVisible, systemBrowserUrl } from '../systemBrowser'

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }

/**
 * Link to another site. In a normal browser it opens a new tab. In the installed
 * app it opens in the system browser (Safari / Chrome), see systemBrowser.ts.
 */
export function ExternalLink({ href, onClick, ...rest }: Props) {
  const system = systemBrowserUrl(href)
  if (!system) {
    return <a {...rest} href={href} onClick={onClick} target="_blank" rel="noopener noreferrer" />
  }
  return (
    <a
      {...rest}
      href={system}
      data-href={href}
      onClick={(e) => {
        onClick?.(e)
        fallbackIfStillVisible(href)
      }}
    />
  )
}
