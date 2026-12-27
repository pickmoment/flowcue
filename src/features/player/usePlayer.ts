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
  useEffect(player.mount, [player])
  return player.snapshot()
}
