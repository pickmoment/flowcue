// Stereo textures are built locally. Loop lengths differ between layers to
// keep details such as falling droplets independent of the underlying wash.
const rate = 24000
const tau = 2 * Math.PI
const random = Math.random
const signed = () => random() * 2 - 1
export type Noise = 'white' | 'pink' | 'brown'
export type Texture = Noise | 'drops' | 'brook' | 'embers' | 'birds' | 'chimes'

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

function events(buffer: AudioBuffer, kind: Exclude<Texture, Noise>) {
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1)
  // Write transients across the seam instead of cutting their tails.
  function emit(
    at: number,
    length: number,
    level: number,
    pan: number,
    freq: number,
    glide: number,
    attack: number,
    rough = 0,
  ) {
    let k = Math.floor(at * rate) % left.length
    const frames = Math.ceil(length * rate),
      rise = attack * rate
    const l = level * Math.sqrt(1 - pan),
      r = level * Math.sqrt(1 + pan)
    let phase = 0,
      decay = 1
    const loss = Math.exp(-6 / frames)
    for (let j = 0; j < frames; j++) {
      const t = j / frames
      phase += (tau * (freq + glide * t)) / rate
      const v = decay * Math.min(1, j / rise) * ((1 - rough) * Math.sin(phase) + rough * signed())
      left[k] += v * l
      right[k] += v * r
      decay *= loss
      if (++k === left.length) k = 0
    }
  }
  if (kind === 'birds') {
    for (let at = 0.3; at < buffer.duration; at += 2.3 + random() * 4.2) {
      const pitch = 1300 + random() * 1300,
        pan = signed() * 0.82,
        count = 2 + Math.floor(random() * 4)
      for (let n = 0; n < count; n++) {
        const f = pitch * (1 + 0.08 * signed())
        emit(
          at + n * 0.19,
          0.25 + random() * 0.13,
          0.14 + random() * 0.14,
          pan,
          f,
          (n % 2 ? -1 : 1) * f * 0.75,
          0.037,
        )
      }
    }
  } else if (kind === 'chimes') {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]
    for (let at = 0.1; at < buffer.duration; at += 0.38 + random() * 2.1) {
      const f = scale[Math.floor(random() * scale.length)],
        pan = signed() * 0.8
      const amount = 0.09 + random() * 0.07
      emit(at, 4.2, amount, pan, f, 0, 0.009)
      emit(at, 3.5, amount * 0.42, pan, f + 1.3, 0, 0.012)
      emit(at, 1.7, amount * 0.25, pan, f * 2.76, 0, 0.003)
    }
  } else {
    for (let at = 0; at < buffer.duration;) {
      const pan = signed() * 0.88,
        weight = random() ** 2
      if (kind === 'drops') {
        emit(at, 0.076, 0.21 * weight, pan, 550 + random() * 2250, 650, 0.0008, 0.18)
        at += 0.003 + random() * 0.025
      } else if (kind === 'brook') {
        const f = 280 + random() ** 2 * 1650
        emit(at, 0.082, 0.21 * weight, pan, f, f * 1.4, 0.002, 0.08)
        at += 0.001 + random() * 0.008
      } else {
        emit(at, 0.018 + random() * 0.11, 0.44 * weight, pan, 190 + random() * 740, -90, 0.0003, 0.86)
        at += 0.006 + random() ** 3 * 0.34
      }
    }
  }
}

export function texture(ctx: BaseAudioContext, kind: Texture) {
  const length =
    kind === 'birds'
      ? 31
      : kind === 'chimes'
        ? 23
        : kind === 'drops'
          ? 17
          : kind === 'brook'
            ? 13
            : kind === 'embers'
              ? 19
              : 11
  const buffer = ctx.createBuffer(2, rate * length, rate)
  if (kind === 'white' || kind === 'pink' || kind === 'brown') {
    for (let ch = 0; ch < 2; ch++) noise(buffer.getChannelData(ch), kind)
  } else events(buffer, kind)
  return buffer
}
