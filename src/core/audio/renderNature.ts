import type { LayerGraph, Adjust } from './layerGraph'
import type { NatureSound } from './instruments/registry'
import { details, type Detail } from './textures'

// Store slow control signals at 32 points per average cycle. The audio clock
// interpolates them even with the screen locked. Vary each rise and fall
// independently and meet the first trough smoothly at the wrap.
function movement(graph: LayerGraph, period: number, rise = 0.5) {
  const { ctx, now, start, set } = graph
  const points = 32
  const buffer = ctx.createBuffer(1, points * 4096, 8000)
  const data = buffer.getChannelData(0)
  let from = -0.6
  let index = 0
  function ramp(target: number, length: number) {
    for (let i = 0; i < length; i++) {
      const t = i / length
      data[index++] = from + (target - from) * t * t * (3 - 2 * t)
    }
    from = target
  }
  while (index < data.length) {
    const remaining = data.length - index
    const last = remaining < 2 * points
    const length = last ? remaining : Math.round(points * (0.6 + Math.random() * 0.8))
    const attack = Math.round(length * (rise + (Math.random() - 0.5) * 0.32))
    ramp(0.26 + Math.random() * 0.74, attack)
    ramp(last ? data[0] : -0.22 - Math.random() * 0.78, length - attack)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const speed = points / buffer.sampleRate
  source.playbackRate.value = speed / period
  source.start(now)
  start(source)
  return {
    period: (seconds: number) => set(source.playbackRate, speed / seconds),
    modulate(param: AudioParam, depth: number, lag = 0) {
      const amount = ctx.createGain()
      amount.gain.value = depth
      amount.connect(param)
      if (lag) {
        const delay = ctx.createDelay()
        delay.delayTime.value = lag
        source.connect(delay).connect(amount)
      } else source.connect(amount)
      return amount.gain
    },
  }
}

export function nature(kind: NatureSound, graph: LayerGraph): Adjust {
  const { background, set, gain, out, filter, loop, stream, ctx } = graph
  function detail(name: Detail, hz: number) {
    const volume = gain(out)
    const color = filter(volume, hz)
    stream(color, details(ctx, name))
    return { volume: volume.gain, color: color.frequency }
  }

  switch (kind) {
    case '빗소리': {
      const rain = background('pink', 0.65, 6000)
      const hiss = background('white', 0.4, 8400)
      const drops = detail('drops', 7500)
      const shower = movement(graph, 14)
      const wash = shower.modulate(rain.volume, 0)
      const spray = shower.modulate(hiss.volume, 0)
      const patter = shower.modulate(drops.volume, 0, 0.25)
      shower.modulate(rain.speed, 0.05)
      shower.modulate(hiss.speed, 0.08)
      return (a, b, c) => {
        set(rain.volume, 0.12 + 0.008 * a)
        set(hiss.volume, 0.006 * a)
        set(drops.volume, b * 0.012)
        set(wash, 0.025 + 0.002 * a)
        set(spray, 0.0022 * a)
        set(patter, 0.003 * b)
        set(rain.color, 1000 + 80 * c)
        set(hiss.color, 1800 + 90 * c)
        set(drops.color, 1100 + 65 * c)
      }
    }
    case '파도': {
      const tide = background('brown', 0.7, 1200)
      const surf = background('pink', 0.32, 3500)
      const foam = background('white', 0.13, 8500)
      // A wave breaks quickly, then the wash and foam trail the crest.
      const swell = movement(graph, 8, 0.33)
      const surge = swell.modulate(tide.volume, 0)
      const wash = swell.modulate(surf.volume, 0, 0.32)
      const spray = swell.modulate(foam.volume, 0, 0.71)
      const ripple = movement(graph, 1.6)
      swell.modulate(tide.speed, 0.06)
      ripple.modulate(surf.speed, 0.09)
      ripple.modulate(foam.speed, 0.12)
      ripple.modulate(foam.color, 1600)
      return (a, b, c) => {
        swell.period(a)
        set(tide.volume, 0.29 + b * 0.0052)
        set(surge, 0.0052 * b)
        set(surf.volume, 0.12 + b * 0.0034)
        set(wash, 0.0034 * b)
        set(foam.volume, c * 0.003)
        set(spray, (c * 0.003 * b) / 100)
      }
    }
    case '시냇물': {
      const current = background('pink', 0.55, 3500)
      const bubbles = detail('brook', 6000)
      const rapids = detail('rapids', 6000)
      const eddy = movement(graph, 4.5)
      const flow = eddy.modulate(current.volume, 0)
      eddy.modulate(current.speed, 0.08)
      return (a, b, c) => {
        set(current.volume, 0.26 + a * 0.0055)
        set(flow, 0.045 + a * 0.001)
        // Crossfade slow and fast droplets without restarting either stream.
        set(bubbles.volume, b * 0.012 * Math.sqrt(1 - a / 100))
        set(rapids.volume, b * 0.012 * Math.sqrt(a / 100))
        set(bubbles.color, 700 + c * 65)
        set(rapids.color, 700 + c * 65)
        set(current.color, 800 + c * 77)
      }
    }
    case '숲속':
    case '산들바람': {
      const birds = kind === '숲속' ? detail('birds', 6400) : undefined
      const breeze = background('pink', 0.45, 620)
      const rustle = background('white', 0.22, 4900)
      const gust = movement(graph, 9)
      const wind = gust.modulate(breeze.volume, 0)
      const leaves = gust.modulate(rustle.volume, 0, 0.23)
      const flutter = movement(graph, 1.35)
      const twigs = flutter.modulate(rustle.volume, 0)
      gust.modulate(breeze.speed, 0.1)
      flutter.modulate(rustle.speed, 0.12)
      gust.modulate(breeze.color, 190)
      flutter.modulate(rustle.color, 950)
      return (a, b, c) => {
        const force = birds ? c : a
        const foliage = birds ? b : c
        gust.period(birds ? 9 : b)
        if (birds) set(birds.volume, a * 0.0065)
        set(breeze.volume, force * 0.012)
        set(wind, force * 0.006)
        set(breeze.color, 340 + force * 7)
        set(rustle.volume, foliage * 0.004)
        set(leaves, foliage * 0.0024)
        set(twigs, foliage * 0.0011)
      }
    }
    case '장작불': {
      const fire = background('brown', 0.75, 780)
      const flames = background('pink', 0.33, 1900)
      const sparks = detail('embers', 8300)
      const blaze = movement(graph, 6)
      const heat = blaze.modulate(fire.volume, 0)
      const flicker = movement(graph, 0.63)
      const flutter = flicker.modulate(flames.volume, 0)
      blaze.modulate(fire.speed, 0.07)
      flicker.modulate(flames.speed, 0.12)
      return (a, b, c) => {
        set(fire.volume, 0.009 * a)
        set(heat, 0.0016 * a)
        set(flames.volume, 0.004 * a)
        set(flutter, 0.0017 * a)
        set(sparks.volume, b * 0.011)
        set(flames.color, 4600 - 39 * c)
        set(sparks.color, 9800 - 75 * c)
        set(fire.color, 1400 - 11 * c)
      }
    }
    case '백색 소음':
    case '분홍색 소음':
    case '갈색 소음': {
      const stereo = gain(out, 0.8)
      const mono = gain(out, 0.4)
      mono.channelCount = 1
      mono.channelCountMode = 'explicit'
      const color = filter(stereo, 9000)
      color.connect(mono)
      const input = kind === '갈색 소음' ? 'brown' : kind === '분홍색 소음' ? 'pink' : 'white'
      loop(input, color)
      return (a, b) => {
        const cutoff =
          input === 'white'
            ? 400 * 30 ** (a / 100)
            : input === 'pink'
              ? 11000 * 0.035 ** (a / 100)
              : 4800 * 0.025 ** (a / 100)
        set(color.frequency, cutoff)
        const w = b / 100,
          level = 1 / Math.sqrt((1 + w * w) / 2)
        set(mono.gain, (1 - w) * level)
        set(stereo.gain, w * level)
      }
    }
  }
}
