import type { LayerGraph, Adjust } from './layerGraph'
import type { NatureSound } from './instruments/registry'

export function nature(
  kind: NatureSound,
  { background, sway, set, gain, out, filter, loop }: LayerGraph,
): Adjust {
  switch (kind) {
    case '빗소리': {
      const rain = background('pink', 0.65, 6000)
      const hiss = background('white', 0.4, 8400)
      const drops = background('drops', 0.6, 7500)
      return (a, b, c) => {
        set(rain.volume, 0.12 + 0.008 * a)
        set(hiss.volume, 0.006 * a)
        set(drops.volume, b * 0.012)
        set(rain.color, 1000 + 80 * c)
        set(hiss.color, 1800 + 90 * c)
        set(drops.color, 1100 + 65 * c)
      }
    }
    case '파도': {
      const tide = background('brown', 0.7, 1200)
      const surf = background('pink', 0.32, 3500)
      const foam = background('white', 0.13, 8500)
      const waves = [
        sway(tide.volumeNode, 0.4, 8),
        sway(surf.volumeNode, 0.3, 8),
        sway(foam.volumeNode, 0.12, 8),
      ]
      // Surf and foam follow the tide; a slower drift prevents identical crests.
      const swell = sway(tide.volumeNode, 0.07, 21)
      return (a, b, c) => {
        for (const w of waves) set(w.rate, 1 / a)
        set(swell.rate, 1 / (a * 2.7))
        set(tide.volume, 0.29 + b * 0.0052)
        set(waves[0].depth, 0.0052 * b)
        set(surf.volume, 0.12 + b * 0.0034)
        set(waves[1].depth, 0.0034 * b)
        set(foam.volume, c * 0.003)
        set(waves[2].depth, (c * 0.003 * b) / 100)
      }
    }
    case '시냇물': {
      const current = background('pink', 0.55, 3500)
      const bubbles = background('brook', 0.75, 6000)
      return (a, b, c) => {
        set(current.volume, 0.26 + a * 0.0055)
        set(bubbles.speed, 0.64 + a * 0.008)
        set(bubbles.volume, b * 0.012)
        set(bubbles.color, 700 + c * 65)
        set(current.color, 800 + c * 77)
      }
    }
    case '숲속':
    case '산들바람': {
      const birds = kind === '숲속' ? background('birds', 0.35, 6400) : undefined
      const breeze = background('pink', 0.45, 620)
      const rustle = background('white', 0.22, 4900)
      const wind = sway(breeze.volumeNode, 0.2, 10)
      const leaves = sway(rustle.volumeNode, 0.16, 7)
      return (a, b, c) => {
        const force = birds ? c : a
        const foliage = birds ? b : c
        const period = birds ? 9 : b
        if (birds) set(birds.volume, a * 0.0065)
        set(breeze.volume, force * 0.012)
        set(wind.depth, force * 0.006)
        set(wind.rate, 1 / period)
        set(breeze.color, 340 + force * 7)
        set(rustle.volume, foliage * 0.004)
        set(leaves.depth, foliage * 0.0032)
        set(leaves.rate, 1 / (period * 0.76))
      }
    }
    case '장작불': {
      const fire = background('brown', 0.75, 780)
      const flames = background('pink', 0.33, 1900)
      const sparks = background('embers', 0.55, 8300)
      const flutter = sway(flames.volumeNode, 0.1, 0.63)
      return (a, b, c) => {
        set(fire.volume, 0.009 * a)
        set(flames.volume, 0.004 * a)
        set(flutter.depth, 0.0017 * a)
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
