import { useEffect, useState } from 'react'

/** Only the full player keeps the display awake. Editor previews never acquire a lock. */
export function useWakeLock(enabled: boolean) {
  const [warning, setWarning] = useState('')
  useEffect(() => {
    setWarning('')
    if (!enabled || !navigator.wakeLock) return
    let lock: WakeLockSentinel | undefined
    let pending: symbol | undefined

    function release() {
      pending = undefined
      const previous = lock
      lock = undefined
      void previous?.release().catch(() => {})
    }
    async function acquire() {
      if (document.hidden || pending || lock) return
      const request = Symbol()
      pending = request
      try {
        const sentinel = await navigator.wakeLock.request('screen')
        // The player may have paused or the page may have been hidden while awaiting permission.
        if (request !== pending || document.hidden) {
          await sentinel.release()
          return
        }
        setWarning('')
        lock = sentinel
        sentinel.addEventListener(
          'release',
          () => {
            if (lock !== sentinel) return
            lock = undefined
            if (!document.hidden) setWarning('기기에서 화면 켜짐 유지를 해제했어요. 자동으로 잠길 수 있어요.')
          },
          { once: true },
        )
      } catch {
        if (pending === request && !document.hidden)
          setWarning('화면 켜짐 유지를 시작하지 못했어요. 절전 모드와 브라우저 권한을 확인해 주세요.')
      } finally {
        if (pending === request) pending = undefined
      }
    }
    function visibility() {
      if (document.hidden) release()
      else void acquire()
    }
    void acquire()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', release)
    window.addEventListener('pageshow', visibility)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', release)
      window.removeEventListener('pageshow', visibility)
      release()
    }
  }, [enabled])
  return enabled ? warning : ''
}
