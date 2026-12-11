import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useInstallPrompt } from './useInstallPrompt'

function fireInstallPrompt(outcome: 'accepted' | 'dismissed') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome }),
  })
  window.dispatchEvent(event)
}

// One sequential flow: the captured event is module state shared by all hooks.
describe('useInstallPrompt', () => {
  it('offers guidance until the browser signals installability', () => {
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.state).toBe('unsupported')
  })

  it('keeps an install prompt that fired before the hook mounted', () => {
    // Chrome fires the event once, early — typically while no consumer is mounted.
    fireInstallPrompt('dismissed')
    const first = renderHook(() => useInstallPrompt())
    expect(first.result.current.state).toBe('available')

    // Leaving and re-entering the settings page must not lose it.
    first.unmount()
    const second = renderHook(() => useInstallPrompt())
    expect(second.result.current.state).toBe('available')
  })

  it('falls back to guidance after the prompt is dismissed', async () => {
    const { result } = renderHook(() => useInstallPrompt())
    await act(() => result.current.promptInstall())
    expect(result.current.state).toBe('unsupported')
  })

  it('reports installed once the prompt is accepted', async () => {
    fireInstallPrompt('accepted')
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.state).toBe('available')
    await act(() => result.current.promptInstall())
    expect(result.current.state).toBe('installed')
  })
})
