import { useEffect, useRef, useState, useContext } from 'react'
import { type Landscape } from '../../core/audio/ambience'
import { DataContext } from '../../shared/ui'
import { Background } from '../../core/audio/background'
import { TextureBank } from '../../core/audio/textureBank'

export function usePreview(value: Landscape, volume: number, blocked: boolean) {
  const data = useContext(DataContext)!
  const ref = useRef<{ ctx: AudioContext; bus: GainNode; bg: Background } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [error, report] = useState('')
  function release() {
    const state = ref.current
    if (!state) return
    ref.current = null
    state.bg.stop()
    void state.ctx.close().catch(() => {})
  }
  function stop() {
    release()
    setPlaying(false)
  }
  useEffect(() => release, [])
  useEffect(() => {
    if (blocked || value.ambience === '없음') {
      stop()
      return
    }
    if (ref.current) {
      const { ctx, bus, bg } = ref.current
      bus.gain.setTargetAtTime(volume / 100, ctx.currentTime, 0.02)
      bg.update(value)
    }
  }, [value.ambience, value.tuning, value.composition, value.trackId, volume, blocked])
  function toggle() {
    if (ref.current) return stop()
    if (blocked || value.ambience === '없음') return
    report('')
    const fail = () => {
      stop()
      report('배경음을 재생할 수 없어요. 브라우저의 소리 설정을 확인해 주세요.')
    }
    try {
      const ctx = new AudioContext()
      const bus = ctx.createGain()
      bus.gain.value = volume / 100
      bus.connect(ctx.destination)
      const bg = new Background(
        ctx,
        new TextureBank(),
        bus,
        ctx.currentTime,
        Infinity,
        data.lib.sounds,
        report,
      )
      ref.current = { ctx, bus, bg }
      void ctx.resume().catch(() => {
        if (ref.current?.ctx === ctx) fail()
      })
      bg.update(value)
      setPlaying(true)
    } catch {
      fail()
    }
  }
  return { playing, toggle, error, stop }
}
