import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useAppUpdate, AUTO_APPLY_WINDOW_MS, MIN_CHECK_GAP_MS } from './useAppUpdate'
import { swState, resetSwState } from './test/stubs/pwa-register'

beforeEach(() => {
  resetSwState()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const fakeReg = (over: Partial<ServiceWorkerRegistration> = {}) =>
  ({
    update: vi.fn().mockResolvedValue(undefined),
    installing: null,
    waiting: null,
    ...over,
  }) as unknown as ServiceWorkerRegistration

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useAppUpdate', () => {
  it('flips to available when a refresh is needed', async () => {
    swState.needRefresh = true
    const { result } = renderHook(() => useAppUpdate())
    await waitFor(() => expect(result.current.status).toBe('available'))
  })

  it('reports error when registration fails', async () => {
    swState.registerError = true
    const { result } = renderHook(() => useAppUpdate())
    await waitFor(() => expect(result.current.status).toBe('error'))
  })

  it('checkForUpdate without a registration reports error', async () => {
    swState.registration = undefined
    const { result } = renderHook(() => useAppUpdate())
    act(() => result.current.checkForUpdate())
    await waitFor(() => expect(result.current.status).toBe('error'))
  })

  it('checkForUpdate resolves to current when no worker is waiting', async () => {
    swState.registration = {
      update: vi.fn().mockResolvedValue(undefined),
      installing: null,
      waiting: null,
    } as unknown as ServiceWorkerRegistration
    const { result } = renderHook(() => useAppUpdate())
    await waitFor(() => expect(result.current).toBeTruthy())
    act(() => result.current.checkForUpdate())
    await waitFor(() => expect(result.current.status).toBe('current'))
  })

  it('checkForUpdate resolves to available when a worker is waiting', async () => {
    swState.registration = {
      update: vi.fn().mockResolvedValue(undefined),
      installing: null,
      waiting: {} as ServiceWorker,
    } as unknown as ServiceWorkerRegistration
    const { result } = renderHook(() => useAppUpdate())
    await waitFor(() => expect(result.current).toBeTruthy())
    act(() => result.current.checkForUpdate())
    await waitFor(() => expect(result.current.status).toBe('available'))
  })

  it('applyUpdate triggers the service worker update', () => {
    const { result } = renderHook(() => useAppUpdate())
    act(() => result.current.applyUpdate())
    expect(swState.updateServiceWorker).toHaveBeenCalledWith(true)
  })

  describe('automatic updates', () => {
    it('checks for an update in the background on start', async () => {
      const reg = fakeReg()
      swState.registration = reg
      renderHook(() => useAppUpdate())
      await waitFor(() => expect(reg.update).toHaveBeenCalledTimes(1))
    })

    it('skips the background check when offline and does not report an error', async () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      const reg = fakeReg()
      swState.registration = reg
      const { result } = renderHook(() => useAppUpdate())
      await Promise.resolve()
      await Promise.resolve()
      expect(reg.update).not.toHaveBeenCalled()
      expect(result.current.status).toBe('idle')
    })

    it('ignores a failing background check (e.g. network lost)', async () => {
      const reg = fakeReg({ update: vi.fn().mockRejectedValue(new Error('offline')) })
      swState.registration = reg
      const { result } = renderHook(() => useAppUpdate())
      await waitFor(() => expect(reg.update).toHaveBeenCalled())
      await Promise.resolve()
      expect(result.current.status).toBe('idle')
    })

    it('installs an update found right after opening the app', async () => {
      swState.needRefresh = true
      renderHook(() => useAppUpdate())
      await waitFor(() => expect(swState.updateServiceWorker).toHaveBeenCalledWith(true))
    })

    it('defers an update found mid-use until the app goes to the background', async () => {
      const now = Date.now()
      const spy = vi.spyOn(Date, 'now').mockReturnValue(now)
      const { rerender } = renderHook(() => useAppUpdate())
      spy.mockReturnValue(now + AUTO_APPLY_WINDOW_MS + 1)
      swState.needRefresh = true
      rerender()
      expect(swState.updateServiceWorker).not.toHaveBeenCalled()
      act(() => setVisibility('hidden'))
      expect(swState.updateServiceWorker).toHaveBeenCalledWith(true)
    })

    it('checks again when the app returns to the foreground (throttled)', async () => {
      const now = Date.now()
      const spy = vi.spyOn(Date, 'now').mockReturnValue(now)
      const reg = fakeReg()
      swState.registration = reg
      renderHook(() => useAppUpdate())
      await waitFor(() => expect(reg.update).toHaveBeenCalledTimes(1))
      act(() => setVisibility('visible'))
      expect(reg.update).toHaveBeenCalledTimes(1) // too soon
      spy.mockReturnValue(now + MIN_CHECK_GAP_MS + 1)
      act(() => setVisibility('visible'))
      expect(reg.update).toHaveBeenCalledTimes(2)
    })
  })
})
