// Use the same resonances for one-shot signals and regularly spaced strikes.
// The gong blooms from a low, bending centre. The two tingsha discs have
// slightly different frequencies, creating an audible beating tail.
const modes = {
  // Hz, gain, attack as a fraction of a beat, decay, initial bend in cents
  공: [
    [94, 0.123, 0.012, 4.4, 58],
    [96.3, 0.064, 0.022, 4, 40],
    [151, 0.095, 0.039, 4.1, 25],
    [209, 0.092, 0.028, 5.3, 30],
    [217, 0.051, 0.035, 5, 13],
    [296, 0.059, 0.047, 4.8, 16],
    [374, 0.047, 0.064, 6.1, 5],
    [483, 0.034, 0.077, 6.5, 12],
    [625, 0.033, 0.045, 7.2, 0],
    [713, 0.022, 0.07, 6.7, 8],
    [954, 0.014, 0.005, 14, 0],
    [1264, 0.01, 0.001, 23, 0],
  ],
  팅샤: [
    [965, 0.085, 0.0007, 5.5, 0],
    [968.7, 0.072, 0.0015, 5.8, 0],
    [1546, 0.041, 0.0008, 7, 0],
    [1552, 0.029, 0.0018, 7.8, 0],
    [2607, 0.022, 0.0006, 11, 0],
    [3466, 0.015, 0.0004, 17, 0],
    [4963, 0.01, 0.0003, 34, 0],
  ],
}
export function metal(
  ctx: BaseAudioContext,
  kind: keyof typeof modes,
  out: AudioNode,
  at: number,
  phase: number,
  register?: (s: AudioScheduledSourceNode) => void,
) {
  const bright = kind === '팅샤'
  const resonance = ctx.createGain()
  resonance.connect(out)
  const nodes = modes[kind].map(([hz, amount, attack, loss, bend], i) => {
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    amp.gain.value = 0
    osc.connect(amp)
    amp.connect(i === 0 ? out : resonance)
    const buffer = ctx.createBuffer(2, 16000, 16000)
    const envelope = buffer.getChannelData(0)
    const detune = buffer.getChannelData(1)
    for (let frame = 0; frame < buffer.length; frame++) {
      const t = frame / buffer.length
      const rise = 1 - Math.exp(-t / attack)
      envelope[frame] = amount * rise * Math.exp(-loss * t) * Math.min(1, (1 - t) * 25)
      detune[frame] = bend * Math.exp(-19 * t)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = !!register
    const split = ctx.createChannelSplitter(2)
    source.connect(split)
    split.connect(amp.gain, 0)
    split.connect(osc.detune, 1)
    return { osc, source, hz }
  })
  let started = false
  return (pitch: number, interval: number, ring: number) => {
    const time = started ? ctx.currentTime : at
    const set = (param: AudioParam, value: number) =>
      started ? param.setTargetAtTime(value, time, 0.03) : param.setValueAtTime(value, time)
    set(resonance.gain, (bright ? 0.1 : 0.24) + 0.009 * ring)
    for (const { osc, source, hz } of nodes) {
      set(osc.frequency, hz * 2 ** (pitch / 12))
      set(source.playbackRate, 1 / interval)
      if (!started) {
        source.start(at, (phase % interval) / interval)
        osc.start(at)
        if (register) {
          register(source)
          register(osc)
        } else osc.stop(at + interval)
      }
    }
    started = true
  }
}
