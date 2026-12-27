import type { Texture } from './textures'
import type { TextureBank } from './textureBank'

export type Adjust = (a: number, b: number, c: number, tempo: number) => void
export type LayerGraph = ReturnType<typeof createLayerGraph>
export function createLayerGraph(
  ctx: BaseAudioContext,
  bank: TextureBank,
  bus: AudioNode,
  origin: number,
  end: number,
  resume: boolean,
) {
  const sources = new Set<AudioScheduledSourceNode>()
  const now = ctx.currentTime
  const gain = (dest: AudioNode, level = 1) => {
    const node = ctx.createGain()
    node.gain.value = level
    node.connect(dest)
    return node
  }
  const out = gain(bus, 0)
  const filter = (dest: AudioNode, hz: number, type: BiquadFilterType = 'lowpass') => {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = hz
    node.Q.value = type === 'bandpass' ? 1.3 : -2
    node.connect(dest)
    return node
  }
  function start(s: AudioScheduledSourceNode) {
    sources.add(s)
    if (Number.isFinite(end)) s.stop(end)
  }
  // Keep one batch ahead of the audio clock. Each buffer includes the tails
  // of its last sounds, so the next batch can start while they decay.
  function stream(dest: AudioNode, render: (seconds: number) => AudioBuffer) {
    const batch = 8
    let next = now
    const offline = ctx instanceof OfflineAudioContext
    const until = offline ? Math.min(end, ctx.length / ctx.sampleRate) : end
    function queue() {
      if (next >= until) return
      const source = ctx.createBufferSource()
      source.buffer = render(Math.min(batch, until - next))
      source.connect(dest)
      next = Math.max(next, ctx.currentTime)
      source.start(next)
      start(source)
      next += batch
      source.onended = () => {
        if (sources.delete(source) && !offline) queue()
      }
    }
    // Offline rendering can finish before the first ended callback runs.
    if (offline) {
      while (next < until) queue()
    } else {
      queue()
      queue()
    }
  }
  function loop(name: Texture, dest: AudioNode) {
    const s = ctx.createBufferSource()
    s.buffer = bank.get(ctx, name)
    s.loop = true
    s.connect(dest)
    s.start(now, Math.max(0, now - origin) % s.buffer.duration)
    start(s)
    return s
  }
  function tone(hz: number, dest: AudioNode) {
    const s = ctx.createOscillator()
    s.frequency.value = hz
    s.connect(dest)
    s.start(now)
    start(s)
    return s.frequency
  }
  function sway(node: GainNode, depth: number, period: number) {
    const mod = ctx.createGain()
    mod.gain.value = depth
    mod.connect(node.gain)
    return { rate: tone(1 / period, mod), depth: mod.gain }
  }
  function background(name: Texture, level: number, hz: number) {
    const volume = gain(out, level)
    const color = filter(volume, hz)
    const source = loop(name, color)
    return { volume: volume.gain, color: color.frequency, speed: source.playbackRate, volumeNode: volume }
  }
  let initialized = false
  function set(param: AudioParam, value: number) {
    if (initialized) param.setTargetAtTime(value, ctx.currentTime, 0.035)
    else param.setValueAtTime(value, ctx.currentTime)
  }
  const phase = resume ? Math.max(0, now - origin) : 0

  return {
    ctx,
    bank,
    out,
    gain,
    filter,
    background,
    loop,
    tone,
    sway,
    start,
    stream,
    set,
    phase,
    now,
    finishUpdate() {
      initialized = true
    },
    stop(at: number) {
      for (const source of sources) source.stop(Math.min(end, at))
      sources.clear()
    },
  }
}
