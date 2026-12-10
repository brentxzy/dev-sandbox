import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export type ServiceWorkerState = 'ready' | 'registering' | 'unsupported'

export interface EnvironmentStatus {
  isOnline: boolean
  swStatus: ServiceWorkerState
  cspEnforced: boolean
}

function checkConnectSrcNone(): boolean {
  if (typeof document === 'undefined') return false
  const meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]')
  const content = meta?.getAttribute('content') ?? ''
  return /connect-src\s+[^;]*'none'/i.test(content)
}

/**
 * Tracks browser connectivity, Service Worker readiness, and CSP enforcement.
 */
export function useEnvironmentStatus(): EnvironmentStatus {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [cspEnforced] = useState<boolean>(() => checkConnectSrcNone())
  const [swActive, setSwActive] = useState<boolean>(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return false
    }
    return Boolean(navigator.serviceWorker.controller)
  })

  const {
    offlineReady: [offlineReady],
  } = useRegisterSW()

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return
    }

    let cancelled = false
    const syncRegistration = () => {
      if (navigator.serviceWorker.controller) {
        setSwActive(true)
        return
      }
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (!cancelled && reg?.active) {
            setSwActive(true)
          }
        })
        .catch(() => {
          // Ignore registration lookup failures in restricted contexts
        })
    }

    syncRegistration()
    navigator.serviceWorker.addEventListener('controllerchange', syncRegistration)
    return () => {
      cancelled = true
      navigator.serviceWorker.removeEventListener('controllerchange', syncRegistration)
    }
  }, [])

  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator
  const swStatus: ServiceWorkerState = !swSupported
    ? 'unsupported'
    : offlineReady || swActive
      ? 'ready'
      : 'registering'

  return {
    isOnline,
    swStatus,
    cspEnforced,
  }
}
