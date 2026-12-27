import { useEffect, useRef, useState } from 'react'
import type { Routine, Session, Sound } from '../../core/types'
import { createPlayer } from '../../core/sessionController'

/** Each mounted player owns one immutable routine snapshot. */
export function usePlayer(r: Routine, sounds: Sound[], onFinish: (session: Session) => void) {
  const finish = useRef(onFinish)
  useEffect(() => {
    finish.current = onFinish
  }, [onFinish])
  const [, refresh] = useState(0)
  const [player] = useState(() =>
    createPlayer(
      r,
      sounds,
      () => refresh((n) => n + 1),
      (session) => finish.current(session),
    ),
  )
  const state = player.snapshot()
  useEffect(player.mount, [player])

  useEffect(() => {
    if (!state.wake || !state.running) return
    let disposed = false,
      pending = false
    let lock: WakeLockSentinel | undefined
    async function acquire() {
      if (document.hidden || lock || disposed || pending) return
      pending = true
      try {
        const sentinel = await navigator.wakeLock.request('screen')
        if (disposed || document.hidden) {
          await sentinel.release()
          return
        }
        lock = sentinel
        sentinel.addEventListener(
          'release',
          () => {
            lock = undefined
            if (!disposed && !document.hidden) player.wakeDenied()
          },
          { once: true },
        )
      } catch {
        if (!disposed && !document.hidden) player.wakeDenied()
      } finally {
        pending = false
      }
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release().catch(() => {})
    }
  }, [player, state.running, state.wake])
  return state
}
