import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallState =
  | 'checking'
  | 'available'
  | 'samsung'
  | 'ios'
  | 'installed'
  | 'unsupported'

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isSamsungInternet(): boolean {
  return /SamsungBrowser/i.test(navigator.userAgent)
}

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

/** Reopen the current page in Chrome via an Android intent URL. */
export function chromeIntentUrl(): string {
  const { host, pathname, search, hash } = window.location
  return `intent://${host}${pathname}${search}${hash}#Intent;scheme=https;package=com.android.chrome;end`
}

// Chrome fires `beforeinstallprompt` once, shortly after load — usually before
// the settings page (the only consumer) has ever mounted. So the event is
// captured here at module load and kept until it is used; the hook just reads
// this shared state.
let deferredPrompt: BeforeInstallPromptEvent | null = null
let installed = false
const subscribers = new Set<() => void>()
const notify = () => subscribers.forEach((fn) => fn())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    // Samsung's native install yields a Play-Protect-distrusted WebAPK;
    // keep steering those users to Chrome instead of offering the prompt.
    if (isSamsungInternet()) return
    deferredPrompt = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferredPrompt = null
    notify()
  })
}

function resolveState(): InstallState {
  if (installed || isStandalone()) return 'installed'
  if (isSamsungInternet()) return 'samsung'
  if (deferredPrompt) return 'available'
  if (isIos()) return 'ios'
  return 'unsupported'
}

export function useInstallPrompt() {
  const [state, setState] = useState<InstallState>('checking')

  useEffect(() => {
    const sync = () => setState(resolveState())
    sync()
    subscribers.add(sync)
    return () => {
      subscribers.delete(sync)
    }
  }, [])

  const promptInstall = async () => {
    const event = deferredPrompt
    if (!event) return
    // The event can only be prompted once; drop it either way.
    deferredPrompt = null
    await event.prompt()
    const { outcome } = await event.userChoice
    // On dismiss this falls back to guidance instead of a dead button.
    if (outcome === 'accepted') installed = true
    notify()
  }

  return { state, promptInstall }
}
