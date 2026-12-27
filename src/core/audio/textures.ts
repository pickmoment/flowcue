const rate = 24000
const tau = 2 * Math.PI
const random = () => Math.random()
const signed = () => random() * 2 - 1
export type Noise = 'white' | 'pink' | 'brown'
export type Texture = Noise | 'chimes'
export type Detail = 'drops' | 'brook' | 'rapids' | 'embers' | 'birds'

function noise(samples: Float32Array, kind: Noise) {
  let slow = 0,
    mid = 0,
    fast = 0,
    dc = 0
  for (let i = 0; i < samples.length; i++) {
    const x = signed()
    let value = x * 0.18
    if (kind === 'pink') {
      slow = 0.99765 * slow + x * 0.099046
      mid = 0.963 * mid + x * 0.2965164
      fast = 0.57 * fast + x * 1.0526913
      value = (slow + mid + fast + x * 0.1848) * 0.058
    } else if (kind === 'brown') {
      slow += 0.014 * (x - slow)
      dc += 0.003 * (slow - dc)
      value = (slow - dc) * 2.45
    }
    samples[i] = value
  }
}

function transient(length: number, freq: number, glide: number, attack: number, rough = 0) {
  const samples = new Float32Array(Math.ceil(length * rate))
  const rise = attack * rate
  const loss = Math.exp(-6 / samples.length)
  let phase = 0
  let decay = 1
  for (let i = 0; i < samples.length; i++) {
    phase += (tau * (freq + glide * (i / samples.length))) / rate
    const tone = Math.sin(phase)
    const value = rough ? (1 - rough) * tone + rough * signed() : tone
    samples[i] = decay * Math.min(1, i / rise) * value
    decay *= loss
  }
  return samples
}

function emitter(buffer: AudioBuffer) {
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)
  return (at: number, level: number, pan: number, samples: Float32Array) => {
    let index = Math.floor(at * rate) % left.length
    const l = level * Math.sqrt(1 - pan)
    const r = level * Math.sqrt(1 + pan)
    for (let i = 0; i < samples.length; i++) {
      left[index] += samples[i] * l
      right[index] += samples[i] * r
      // Only the looping chimes wrap. Nature buffers include their tails.
      if (++index === left.length) index = 0
    }
  }
}

export function texture(ctx: BaseAudioContext, kind: Texture) {
  const buffer = ctx.createBuffer(2, rate * (kind === 'chimes' ? 23 : 11), rate)
  if (kind !== 'chimes') {
    for (let ch = 0; ch < 2; ch++) noise(buffer.getChannelData(ch), kind)
    return buffer
  }
  const emit = emitter(buffer)
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]
  for (let at = 0.1; at < buffer.duration; at += 0.38 + random() * 2.1) {
    const f = scale[Math.floor(random() * scale.length)],
      pan = signed() * 0.8
    const amount = 0.09 + random() * 0.07
    emit(at, amount, pan, transient(4.2, f, 0, 0.009))
    emit(at, amount * 0.42, pan, transient(3.5, f + 1.3, 0, 0.012))
    emit(at, amount * 0.25, pan, transient(1.7, f * 2.76, 0, 0.003))
  }
  return buffer
}

function birdCall(emit: ReturnType<typeof emitter>, at: number, pan: number) {
  const pitch = 1450 + random() * 1350
  const count = 1 + Math.floor(random() * 5)
  const gap = 0.1 + random() * 0.16
  const level = 0.12 + random() * 0.15
  const bend = signed() * 0.48
  for (let n = 0; n < count; n++) {
    const f = pitch * (1 + 0.09 * signed())
    const glide = f * (bend + signed() * 0.2)
    emit(at, level * (1 + signed() * 0.18), pan, transient(0.17 + random() * 0.23, f, glide, 0.024))
    at += gap * (1 + signed() * 0.2)
  }
  return at + 0.65 + random() ** 1.6 * 8
}

export function details(ctx: BaseAudioContext, kind: Detail) {
  // A stream can have hundreds of bubbles per second. Mix a pool of individual
  // droplets, picking their time, position and level independently on each hit.
  const speed = kind === 'rapids' ? 1.38 : 0.68
  const droplets: Float32Array[] = []
  if (kind === 'drops' || kind === 'brook' || kind === 'rapids') {
    for (let i = 0; i < 96; i++) {
      if (kind === 'drops') {
        const f = 480 + random() * 2350
        droplets.push(transient(0.045 + random() * 0.06, f, 240 + random() * 810, 0.0008, 0.25))
      } else {
        const f = (280 + random() ** 2 * 1650) * speed
        droplets.push(transient(0.082 / speed, f, f * (0.8 + random()), 0.002, 0.08))
      }
    }
  }
  // Carry the next onset across batches, including quiet spells between calls.
  let at = kind === 'birds' ? 0.4 + random() * 2.4 : 0
  let pace = 1
  let changeAt = 0
  return (seconds: number) => {
    // Leave space for the entire last call (up to five notes) or droplet.
    const tail = kind === 'birds' ? 1.7 : 0.14
    const buffer = ctx.createBuffer(2, Math.ceil(rate * (seconds + tail)), rate)
    const emit = emitter(buffer)
    while (at < seconds) {
      const pan = signed() * 0.88
      if (kind === 'birds') {
        at = birdCall(emit, at, pan)
        continue
      }
      if (at >= changeAt) {
        pace = 0.6 + random() * 0.9
        changeAt = at + 0.4 + random() * 2.6
      }
      const weight = random() ** 2
      if (kind === 'embers') {
        const spark = transient(0.018 + random() * 0.11, 190 + random() * 740, -90, 0.0003, 0.86)
        emit(at, 0.4 * weight, pan, spark)
        at += (0.006 + random() ** 3 * 0.34) * pace
      } else {
        const drop = droplets[Math.floor(random() * droplets.length)]
        emit(at, 0.2 * weight, pan, drop)
        const gap = kind === 'drops' ? 0.002 + random() ** 2 * 0.041 : (0.001 + random() ** 2 * 0.012) / speed
        at += gap * pace
      }
    }
    at -= seconds
    changeAt -= seconds
    return buffer
  }
}
