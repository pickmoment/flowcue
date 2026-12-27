import { useSyncExternalStore } from 'react'

interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface PwaStatus {
  offlineReady: boolean
  installed: boolean
  canInstall: boolean
  updateReady: boolean
}

const initialStatus: PwaStatus = {
  offlineReady: false,
  installed: false,
  canInstall: false,
  updateReady: false,
}

const subscribers = new Set<() => void>()
let status = initialStatus
let promptEvent: InstallPromptEvent | undefined
let registration: ServiceWorkerRegistration | undefined
let requestedUpdate: ServiceWorker | undefined

function setStatus(changes: Partial<PwaStatus>) {
  const next = { ...status, ...changes }
  if (
    next.offlineReady === status.offlineReady &&
    next.installed === status.installed &&
    next.canInstall === status.canInstall &&
    next.updateReady === status.updateReady
  )
    return
  status = next
  subscribers.forEach((subscriber) => subscriber())
}

function subscribe(subscriber: () => void) {
  subscribers.add(subscriber)
  return () => subscribers.delete(subscriber)
}

function install() {
  if (!promptEvent) return
  const event = promptEvent
  promptEvent = undefined
  setStatus({ canInstall: false })
  void event.prompt().catch(() => undefined)
}

function update() {
  const waiting = registration?.waiting
  if (!waiting || requestedUpdate) return
  requestedUpdate = waiting
  waiting.postMessage({ type: 'ACTIVATE_UPDATE' })
}

function watchInstallation() {
  const displayMode = window.matchMedia('(display-mode: standalone)')
  const browser = navigator as Navigator & { standalone?: boolean }
  const readDisplayMode = () => setStatus({ installed: displayMode.matches || browser.standalone === true })
  readDisplayMode()
  displayMode.addEventListener('change', readDisplayMode)

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    promptEvent = event as InstallPromptEvent
    setStatus({ canInstall: true })
  })

  window.addEventListener('appinstalled', () => {
    promptEvent = undefined
    setStatus({ installed: true, canInstall: false })
  })
}

async function registerWorker() {
  const workers = navigator.serviceWorker
  const workerUrl = new URL('./sw.js', window.location.href)
  const refreshStatus = () => {
    const controller = workers.controller
    const offlineReady = controller?.scriptURL === workerUrl.href
    setStatus({
      offlineReady,
      updateReady:
        offlineReady && registration?.waiting?.state === 'installed' && registration.waiting !== controller,
    })
    if (requestedUpdate && controller === requestedUpdate) window.location.reload()
  }

  workers.addEventListener('controllerchange', refreshStatus)
  refreshStatus()

  try {
    registration = await workers.register(workerUrl, { updateViaCache: 'none' })
  } catch {
    registration = await workers.getRegistration(workerUrl).catch(() => undefined)
    if (registration?.scope !== new URL('./', workerUrl).href) registration = undefined
  }
  if (!registration) return

  const watchInstalling = () => {
    registration?.installing?.addEventListener('statechange', refreshStatus)
    refreshStatus()
  }
  registration.addEventListener('updatefound', watchInstalling)
  watchInstalling()

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void registration?.update().catch(() => undefined)
  })
}

if (typeof window !== 'undefined') {
  watchInstallation()
  if (import.meta.env.PROD && 'serviceWorker' in navigator) void registerWorker()
}

export function usePwa() {
  return {
    ...useSyncExternalStore(
      subscribe,
      () => status,
      () => initialStatus,
    ),
    install,
    update,
  }
}
