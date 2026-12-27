import { useRef } from 'react'
import { clock, time } from '../../core/catalog'

import type { Segment } from '../../core/types'

export function SeekBar({
  segments,
  position,
  total,
  setPreview,
  seek,
}: {
  segments: Segment[]
  position: number
  total: number
  setPreview: (time: number | null) => void
  seek: (time: number) => void
}) {
  const dragging = useRef(false)
  return (
    <div className="ap-position">
      <div className="ap-track" aria-hidden="true">
        {segments.length < 50 ? (
          segments.map((step, i) => (
            <div key={i} style={{ flex: step.seconds }}>
              <div
                style={{
                  width: Math.min(100, Math.max(0, ((position - step.at) / step.seconds) * 100)) + '%',
                }}
              />
            </div>
          ))
        ) : (
          <div style={{ flex: 1 }}>
            <div style={{ width: (position / total) * 100 + '%' }} />
          </div>
        )}
        <i style={{ left: (position / total) * 100 + '%' }} />
      </div>
      <input
        type="range"
        min="0"
        max={total}
        step="1"
        value={Math.floor(position)}
        aria-label="루틴 재생 위치"
        aria-valuetext={time(position) + ' / ' + time(total)}
        onPointerDown={(event) => {
          dragging.current = true
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onChange={(e) => (dragging.current ? setPreview(+e.target.value) : seek(+e.target.value))}
        onPointerUp={(event) => {
          if (dragging.current) seek(+event.currentTarget.value)
          dragging.current = false
          setPreview(null)
        }}
        onPointerCancel={() => {
          dragging.current = false
          setPreview(null)
        }}
      />
      <div className="ap-stamps">
        <span>{clock(position)}</span>
        <span>{clock(total)}</span>
      </div>
    </div>
  )
}
