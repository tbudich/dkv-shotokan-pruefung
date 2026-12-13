import { useCallback, useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export type UpdateStatus = 'idle' | 'checking' | 'available' | 'current' | 'error'

export interface AppUpdate {
  status: UpdateStatus
  checkForUpdate: () => void
  applyUpdate: () => void
}

/** An update found this soon after opening/resuming the app is applied at once. */
export const AUTO_APPLY_WINDOW_MS = 30_000
/** Minimum gap between silent background checks (resume, reconnect). */
export const MIN_CHECK_GAP_MS = 60_000
/** Background check while the app stays open. */
const PERIODIC_CHECK_MS = 60 * 60 * 1000

/**
 * Owns the PWA update flow. Call this once at the app root so the service worker
 * registers on every load, then pass the result to the settings UI.
 *
 * Automatic flow: on start, when the app comes back to the foreground, when the
 * device reconnects, and hourly, it silently asks the service worker to look for
 * a new version. Offline, the check is skipped (or its failure ignored), so the
 * cached app keeps working. A found update is installed right away if the app was
 * just opened/resumed; otherwise it is installed the next time the app goes to the
 * background (or is reopened), so nobody gets reloaded mid-reading.
 *
 * Manual flow (settings page): `checkForUpdate` and `applyUpdate`.
 */
export function useAppUpdate(): AppUpdate {
  const [status, setStatus] = useState<UpdateStatus>('idle')
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const openedAtRef = useRef(Date.now())
  const lastCheckRef = useRef(0)
  const appliedRef = useRef(false)
  const needRefreshRef = useRef(false)

  /** Silent, non-blocking check. Never surfaces errors (e.g. offline). */
  const backgroundCheck = useCallback((force = false) => {
    const reg = registrationRef.current
    if (!reg) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    const now = Date.now()
    if (!force && now - lastCheckRef.current < MIN_CHECK_GAP_MS) return
    lastCheckRef.current = now
    try {
      void Promise.resolve(reg.update()).catch(() => {})
    } catch {
      // Some browsers throw synchronously when offline / in an invalid state.
    }
  }, [])

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, r) {
      registrationRef.current = r
      backgroundCheck(true)
    },
    onRegisterError() {
      setStatus('error')
    },
  })

  const updateRef = useRef(updateServiceWorker)
  updateRef.current = updateServiceWorker

  const apply = useCallback(() => {
    if (appliedRef.current) return
    appliedRef.current = true
    void updateRef.current(true)
  }, [])

  // A waiting worker means an update is ready: install it now if the app was just
  // opened (or is in the background), otherwise wait for the next background/open.
  useEffect(() => {
    needRefreshRef.current = needRefresh
    if (!needRefresh) return
    setStatus('available')
    const justOpened = Date.now() - openedAtRef.current < AUTO_APPLY_WINDOW_MS
    if (justOpened || document.visibilityState === 'hidden') apply()
  }, [needRefresh, apply])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (needRefreshRef.current) apply()
        return
      }
      openedAtRef.current = Date.now()
      if (needRefreshRef.current) apply()
      else backgroundCheck()
    }
    const onOnline = () => backgroundCheck()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)
    const timer = setInterval(() => backgroundCheck(true), PERIODIC_CHECK_MS)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
      clearInterval(timer)
    }
  }, [apply, backgroundCheck])

  const checkForUpdate = useCallback(() => {
    const reg = registrationRef.current
    if (!reg) {
      setStatus('error')
      return
    }
    setStatus('checking')
    lastCheckRef.current = Date.now()
    reg
      .update()
      .then(() => {
        const sw = reg.installing
        if (sw) {
          // A new worker is downloading; resolve once it reaches a terminal
          // state. `reg.waiting` (not the page's current controller) is what
          // tells us a new version is staged and ready to apply.
          const onStateChange = () => {
            if (sw.state === 'installed') {
              setStatus(reg.waiting ? 'available' : 'current')
              sw.removeEventListener('statechange', onStateChange)
            } else if (sw.state === 'redundant') {
              setStatus('error')
              sw.removeEventListener('statechange', onStateChange)
            }
          }
          sw.addEventListener('statechange', onStateChange)
          // Guard against the worker having already settled before we attached.
          if (sw.state === 'installed' || sw.state === 'redundant') onStateChange()
          return
        }
        setStatus(reg.waiting ? 'available' : 'current')
      })
      .catch(() => setStatus('error'))
  }, [])

  const applyUpdate = useCallback(() => {
    appliedRef.current = true
    void updateServiceWorker(true)
  }, [updateServiceWorker])

  return { status, checkForUpdate, applyUpdate }
}
