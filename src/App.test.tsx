import { describe, it, expect, beforeEach, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { resetSwState } from './test/stubs/pwa-register'

function renderApp(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App routing', () => {
  beforeEach(() => {
    resetSwState()
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('shows the overview title on the home route', () => {
    renderApp('/')
    // h1 text content: "Shotokan Prüfungsordnung 9. Kyu – 8. Dan"
    expect(screen.getByRole('heading', { name: /Shotokan Prüfungsordnung/ })).toBeInTheDocument()
  })

  it('titles the glossary route', () => {
    renderApp('/glossar')
    expect(screen.getByRole('heading', { name: /Glossar/ })).toBeInTheDocument()
  })

  it('titles the settings route, which holds only app options', () => {
    renderApp('/einstellung')
    expect(screen.getByRole('heading', { name: /Einstellung/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Darstellung' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Grundsätze für die Prüfungen/ })).toBeNull()
  })

  it('shows the exam notes on their own route', () => {
    renderApp('/hinweise')
    expect(screen.getByRole('heading', { name: /Hinweise/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Grundsätze für die Prüfungen/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Legende zu Grundschule/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Darstellung' })).toBeNull()
  })

  it('redirects the old /info route to the settings', () => {
    renderApp('/info')
    expect(screen.getByRole('heading', { name: /Einstellung/ })).toBeInTheDocument()
  })

  it('shows a belt header and back button on a grade detail', () => {
    renderApp('/grade/9-kyu')
    expect(screen.getByText('9. Kyu')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Zur Gürtel-Übersicht/ })).toBeInTheDocument()
  })

  it('falls back to home for an unknown path', () => {
    renderApp('/totally-unknown')
    // The catch-all route renders HomePage; AppBar shows the home h1
    expect(screen.getByRole('heading', { name: /Shotokan Prüfungsordnung/ })).toBeInTheDocument()
  })

  it('follows system color-scheme changes outside the settings page', () => {
    let dark = false
    const listeners = new Set<() => void>()
    const original = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      get matches() {
        return dark
      },
      media: query,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }))
    try {
      renderApp('/')
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
      dark = true
      act(() => listeners.forEach((fn) => fn()))
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    } finally {
      window.matchMedia = original
    }
  })

  it('focuses the scroll container so keyboard scrolling works', () => {
    renderApp('/grade/9-kyu')
    expect(document.activeElement).toBe(document.querySelector('main.scroller'))
  })
})
