import { useEffect, useState } from 'react'
import { type Routine, type Sound } from '../../core/types'
import { clock } from '../../core/catalog'
import { Modal } from '../../shared/ui'
import { usePlayer } from '../player/usePlayer'

export function Preview({
  r,
  sounds,
  at,
  until,
  close,
}: {
  r: Routine
  sounds: Sound[]
  at: number
  until: number
  close: () => void
}) {
  const p = usePlayer({ ...r, endBell: false }, sounds, close)
  const [begun, begin] = useState(false)
  const done = p.position >= until
  useEffect(() => {
    if (done && p.running) p.pause()
  }, [done, p.running, p.pause])
  return (
    <Modal title="안내 미리 듣기" onClose={close}>
      <div className="pad stack">
        <p className="help">{clock(at)}부터 안내와 배경음을 함께 들어보세요.</p>
        <div className="row">
          <strong>
            {clock(p.position)} / {clock(until)}
          </strong>
          <button
            className="btn primary"
            onClick={() => {
              if (p.running) p.pause()
              else {
                if (!begun || done) {
                  p.seek(at)
                  begin(true)
                }
                p.play()
              }
            }}
          >
            {p.running ? '일시 정지' : begun && !done ? '이어서 듣기' : '미리 듣기'}
          </button>
        </div>
        {p.error && <p role="alert">{p.error}</p>}
      </div>
    </Modal>
  )
}
