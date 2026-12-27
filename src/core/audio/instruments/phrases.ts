import { soundscapes, isBowl, type Instrument, type Composition } from '../ambience'

// Ratio, strength, beating offset in Hz and optional faster transient decay.
type Part = [number, number, number?, boolean?]
const partials: Record<Instrument, Part[]> = {
  싱잉볼: [
    [1, 0.172],
    [1, 0.076, 1.7],
    [2.69, 0.095],
    [4.81, 0.034],
  ],
  '앰비언트 패드': [
    [1, 0.122],
    [1.002, 0.037],
    [2, 0.036],
    [3, 0.012],
  ],
  풍경소리: [
    [1, 0.116],
    [1, 0.05, 1.4],
    [2.76, 0.031],
    [4.08, 0.01],
  ],
  칼림바: [
    [1, 0.19],
    [2, 0.038],
    [3.02, 0.046, 0, true],
    [5.93, 0.09, 0, true],
    [8.7, 0.033, 0, true],
  ],
  핸드팬: [
    [1, 0.174],
    [1, 0.042, 1.1],
    [2, 0.116],
    [3, 0.081],
    [4.15, 0.057, 0, true],
    [6.18, 0.033, 0, true],
  ],
  '대나무 피리': [
    [1, 0.125],
    [2, 0.04],
    [3, 0.016],
    [4, 0.009],
    [5, 0.006],
  ],
  모노코드: [
    [1, 0.093],
    [1, 0.047, -0.63],
    [1, 0.046, 0.88],
    [2, 0.071, 0.37],
    [3, 0.047, 1.25],
    [4, 0.04, -1.4],
    [5, 0.026, 0.95],
    [6, 0.02, 2.1],
    [8, 0.015],
  ],
  '크리스털 싱잉볼': [
    [1, 0.15],
    [1, 0.053, 0.55],
    [2.005, 0.049],
    [3.97, 0.022],
    [5.43, 0.012],
  ],
}
// Times are in beats, so attacks and releases follow the selected tempo.
const envelopes: Record<Instrument, [number, number, number]> = {
  싱잉볼: [0.003, 0.045, 4.6],
  '크리스털 싱잉볼': [0.027, 0.19, 2.55],
  '앰비언트 패드': [0.34, 0.82, 0.22],
  풍경소리: [0.014, 0.32, 1.48],
  칼림바: [0.003, 0.13, 2.35],
  핸드팬: [0.008, 0.32, 1.74],
  '대나무 피리': [0.115, 0.22, 0.11],
  모노코드: [0.035, 0.63, 0.57],
}
// Each built-in phrase has two eight-note lines. Pitches are semitones above the
// instrument's tonic. Beat lengths include room to breathe at each cadence.
const phrases = [
  {
    notes: [0, 4, 7, 9, 7, 4, 2, 0, 4, 7, 12, 9, 7, 2, 4, 0],
    beats: [2, 1, 2, 1, 2, 1, 1, 4, 2, 1, 2, 1, 2, 1, 1, 4],
    seconds: 1.08,
  },
  {
    notes: [7, 3, 5, 7, 10, 7, 5, 3, 0, 3, 7, 5, 3, 0, -2, 0],
    beats: [2, 2, 1, 3, 2, 1, 1, 4, 2, 2, 1, 3, 1, 2, 1, 4],
    seconds: 1.33,
  },
  {
    notes: [2, 7, 9, 7, 2, 5, 7, 0, 2, 7, 12, 9, 7, 5, 2, 0],
    beats: [1, 1, 2, 2, 1, 1, 1, 3, 1, 1, 2, 2, 1, 1, 1, 3],
    seconds: 0.92,
  },
]

// A looping two-channel control signal drives pitch and amplitude together.
// This keeps the sequence running on the audio clock without JS timers.
// Two alternating voices allow the previous note to decay into the next.
export function melody(
  ctx: BaseAudioContext,
  instrument: Instrument,
  pattern: number,
  bus: AudioNode,
  phase: number,
  register: (s: AudioScheduledSourceNode) => void,
  custom?: Composition,
  air?: AudioBuffer,
) {
  const phrase = custom
    ? { ...custom, seconds: 1 }
    : pattern
      ? phrases[pattern - 1]
      : { notes: [0], beats: [3], seconds: 1 }
  const bowl = isBowl(instrument)
  const flute = instrument === '대나무 피리'
  const [rise, fall, loss] = envelopes[instrument]
  const pad = instrument === '앰비언트 패드'
  // Repeat an odd-length score twice so the last note can overlap the
  // first without reusing the same oscillator at the loop boundary.
  const beats =
    bowl && !custom
      ? phrase.beats.map(() => 1)
      : !bowl && phrase.beats.length % 2
        ? [...phrase.beats, ...phrase.beats]
        : phrase.beats
  const total = beats.reduce((a, b) => a + b, 0)
  const frames = 1000
  const rate = 8000
  const controls: AudioBufferSourceNode[] = []
  const tones: { node: OscillatorNode; ratio: number; drift: number }[] = []
  const resonance = ctx.createGain()
  resonance.connect(bus)
  const parts = partials[instrument]
  const vibrato = ctx.createGain()
  if (flute) {
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 4.85
    lfo.connect(vibrato)
    lfo.start()
    register(lfo)
  }
  const voices = bowl ? 1 : 2
  for (let voice = 0; voice < voices; voice++) {
    const shape = ctx.createBuffer(3, total * frames, rate)
    const transient = shape.getChannelData(2)
    const cents = shape.getChannelData(0)
    const volume = shape.getChannelData(1)
    let at = 0
    beats.forEach((duration, n) => {
      const note = phrase.notes[n % phrase.notes.length]
      if (n % voices === voice && !(custom && note === -1)) {
        const next = phrase.notes[(n + 1) % phrase.notes.length]
        const length = bowl ? 1 : duration + (flute || (custom && next === -1) ? 0 : pad ? 0.7 : 0.94)
        const accent = [1, 0.77, 0.88, 0.71, 0.93, 0.82, 0.75, 0.86][n % 8]
        for (let f = 0; f < length * frames; f++) {
          const t = f / frames
          const j = (at * frames + f) % volume.length
          const attack = Math.min(1, t / rise)
          const release = Math.min(1, (length - t) / fall)
          const decay = Math.exp(-loss * t)
          const bend = flute ? -37 : instrument === '핸드팬' ? 26 : 0
          cents[j] = note * 100 + bend * Math.exp(-t * (flute ? 15 : 42))
          volume[j] = accent * attack * release * decay
          transient[j] = volume[j] * Math.exp(-t * 9)
        }
      }
      at += duration
    })
    const envelope = ctx.createBufferSource()
    envelope.buffer = shape
    envelope.loop = true
    const split = ctx.createChannelSplitter(3)
    envelope.connect(split)
    controls.push(envelope)
    if (flute && air) {
      const noise = ctx.createBufferSource()
      noise.buffer = air
      noise.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = 1650
      band.Q.value = 0.86
      const breath = ctx.createGain()
      breath.gain.value = 0
      split.connect(breath.gain, 1)
      split.connect(breath.gain, 2)
      noise.connect(band).connect(breath).connect(resonance)
      noise.start()
      register(noise)
    }
    for (const [i, [ratio, level, drift = 0, short]] of parts.entries()) {
      const amp = ctx.createGain()
      amp.gain.value = 0
      split.connect(amp.gain, short ? 2 : 1)
      const scale = ctx.createGain()
      scale.gain.value = level
      amp.connect(scale)
      const adjustable =
        bowl || instrument === '칼림바' || instrument === '핸드팬' || instrument === '모노코드'
      scale.connect(adjustable && i > 0 ? resonance : bus)
      const node = ctx.createOscillator()
      if (flute) vibrato.connect(node.detune)
      split.connect(node.detune, 0)
      node.connect(amp)
      tones.push({ node, ratio, drift })
    }
  }
  let started = false
  return (pitch: number, tempo: number, ring = 100, depth = 0) => {
    const now = ctx.currentTime
    const seconds = bowl ? tempo : (phrase.seconds * 100) / tempo
    const speed = frames / (rate * seconds)
    const base = soundscapes[instrument].tune.tonic * 2 ** (pitch / 12)
    function tune(param: AudioParam, value: number) {
      if (started) param.setTargetAtTime(value, now, 0.035)
      else param.setValueAtTime(value, now)
    }
    tune(resonance.gain, ring / (flute ? 420 : 100))
    if (flute) tune(vibrato.gain, depth * 0.23)
    for (const { node, ratio, drift } of tones) {
      tune(node.frequency, base * ratio + drift)
      if (!started) {
        node.start(now)
        register(node)
      }
    }
    for (const source of controls) {
      tune(source.playbackRate, speed)
      if (!started) {
        source.start(now, (phase % (seconds * total)) * speed)
        register(source)
      }
    }
    started = true
  }
}
