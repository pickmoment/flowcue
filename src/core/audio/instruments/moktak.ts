import { soundscapes } from './registry'

// The mallet excites the air cavity and several non-harmonic shell modes.
// Store the direct hit and reflections separately for live resonance control.
function renderHit() {
  const rate = 16000
  const dry = new Float32Array(rate * 0.48)
  const room = new Float32Array(dry.length)
  const modes = [
    // Frequency, amplitude, decay time (seconds)
    [315, 0.11, 0.023],
    [532, 0.37, 0.052],
    [704, 0.14, 0.031],
    [1138, 0.18, 0.022],
    [1540, 0.11, 0.014],
    [2470, 0.095, 0.008],
    [3660, 0.05, 0.004],
  ]
  let seed = 91
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  for (let i = 0; i < dry.length; i++) {
    const t = i / rate
    const attack = Math.min(1, t / 0.0008)
    const time = t + 0.00048 * (1 - Math.exp(-t / 0.006))
    let value = noise() * 0.17 * Math.exp(-t / 0.0028)
    for (const [f, level, decay] of modes)
      value += level * Math.sin(2 * Math.PI * f * time) * Math.exp(-t / decay)
    dry[i] = attack * value
  }
  // Irregular early reflections, followed by a denser, softer tail.
  for (let delay = 0.012; delay < 0.42; delay += 0.001 + 0.008 * Math.exp(-delay * 22) * (1 + noise())) {
    const offset = Math.round(rate * delay)
    const gain = noise() * 0.24 * Math.exp(-delay / 0.11)
    for (let i = offset; i < room.length; i++) room[i] += dry[i - offset] * gain
  }
  for (let i = 0; i < room.length; i++) room[i] *= Math.min(1, (room.length - i) / 320)
  return { rate, dry, room }
}
let hit: ReturnType<typeof renderHit> | undefined

export function moktakBuffer(ctx: BaseAudioContext, loop = false) {
  const { rate, dry, room } = (hit ??= renderHit())
  if (!loop) {
    const buffer = ctx.createBuffer(1, dry.length, rate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = 0.57 * (dry[i] + 0.5 * room[i])
    return buffer
  }
  // At +12 semitones the source travels twice as far between hits.
  const [pitch, interval] = soundscapes.목탁.controls
  const buffer = ctx.createBuffer(2, rate * interval.max * 2 ** (pitch.max / 12), rate)
  buffer.copyToChannel(dry, 0)
  buffer.copyToChannel(room, 1)
  return buffer
}
