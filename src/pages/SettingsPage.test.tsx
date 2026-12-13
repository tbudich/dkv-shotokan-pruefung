import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SettingsPage } from './SettingsPage'
import type { AppUpdate } from '../useAppUpdate'
import { useTheme } from '../useTheme'

// The theme lives at the app root (see App.tsx); mirror that wiring here.
function Page({ update }: { update: AppUpdate }) {
  return <SettingsPage update={update} theme={useTheme()} />
}

function makeUpdate(over: Partial<AppUpdate> = {}): AppUpdate {
  return { status: 'idle', checkForUpdate: vi.fn(), applyUpdate: vi.fn(), ...over }
}

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('shows the version line', () => {
    render(<Page update={makeUpdate()} />)
    // __APP_VERSION__ is "test", __BUILD_DATE__ is "2026-01-01" → "01.01.2026"
    expect(screen.getByText(/Version test/)).toBeInTheDocument()
  })

  it('toggles the theme via the segmented buttons', async () => {
    render(<Page update={makeUpdate()} />)
    const dark = screen.getByRole('button', { name: 'Dunkel' })
    await userEvent.click(dark)
    expect(dark).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('calls checkForUpdate from the idle button', async () => {
    const update = makeUpdate({ status: 'idle' })
    render(<Page update={update} />)
    await userEvent.click(screen.getByRole('button', { name: /Nach Updates suchen/ }))
    expect(update.checkForUpdate).toHaveBeenCalled()
  })

  it('offers install when an update is available', async () => {
    const update = makeUpdate({ status: 'available' })
    render(<Page update={update} />)
    await userEvent.click(screen.getByRole('button', { name: /Update installieren/ }))
    expect(update.applyUpdate).toHaveBeenCalled()
  })

  it('reflects checking, current, and error statuses', () => {
    const { rerender } = render(<Page update={makeUpdate({ status: 'checking' })} />)
    // When checking, button text is "Suche …" and it is disabled
    expect(screen.getByRole('button', { name: /Suche/ })).toBeDisabled()
    rerender(<Page update={makeUpdate({ status: 'current' })} />)
    expect(screen.getByText(/Auf dem neuesten Stand/)).toBeInTheDocument()
    rerender(<Page update={makeUpdate({ status: 'error' })} />)
    expect(screen.getByText(/Prüfung nicht möglich/)).toBeInTheDocument()
  })

  it('links to the official PDF on karate.de, opening outside the app shell', () => {
    render(<Page update={makeUpdate()} />)
    expect(screen.getByRole('heading', { name: 'PDF-Version' })).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /Offizielles PDF öffnen/ })
    expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/www\.karate\.de\/.+\.pdf$/))
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('opens the PDF in Safari from the installed iOS app', () => {
    const nav = navigator as Navigator & { standalone?: boolean }
    Object.defineProperty(nav, 'standalone', { value: true, configurable: true })
    try {
      render(<Page update={makeUpdate()} />)
      const link = screen.getByRole('link', { name: /Offizielles PDF öffnen/ })
      expect(link).toHaveAttribute('href', expect.stringMatching(/^x-safari-https:\/\/www\.karate\.de\/.+\.pdf$/))
      expect(link).not.toHaveAttribute('target')
    } finally {
      delete nav.standalone
    }
  })
})
