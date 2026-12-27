import { melody } from './phrases'
import { metal } from './metals'

import type { Composition } from '../ambience'
import type { InstrumentSound } from './registry'
import type { LayerGraph, Adjust } from '../layerGraph'

export function instrument(
  kind: InstrumentSound,
  { ctx, bank, out, gain, background, phase, start, filter, now, sway, tone, set }: LayerGraph,
  pattern: number,
  composition?: Composition,
): Adjust {
  switch (kind) {
    case '풍경소리': {
      const wind = background('pink', 0.24, 750)
      const chimes = pattern ? undefined : background('chimes', 0.75, 8000)
      const bells = chimes?.volumeNode ?? gain(out)
      const play = pattern ? melody(ctx, kind, pattern, bells, phase, start, composition) : undefined
      const echo = ctx.createDelay(1)
      echo.delayTime.value = 0.31
      const reflections = gain(out, 0)
      bells.connect(echo)
      echo.connect(reflections)
      return (a, b, c, tempo) => {
        if (chimes) set(chimes.speed, 2 ** (a / 12))
        play?.(a, tempo)
        set(reflections.gain, b * 0.0065)
        set(wind.volume, c * 0.009)
      }
    }
    case '팅샤':
    case '공':
      return metal(ctx, kind, out, ctx.currentTime, phase, start)
    case '크리스털 싱잉볼':
      return melody(ctx, kind, pattern, out, phase, start, composition)
    case '대나무 피리': {
      const play = melody(ctx, kind, pattern, out, phase, start, composition, bank.get(ctx, 'white'))
      return (a, b, c, tempo) => play(a, tempo, b, c)
    }
    case '칼림바':
    case '핸드팬':
    case '모노코드': {
      const dry = gain(out)
      const room = gain(out, 0)
      const play = melody(ctx, kind, pattern, dry, phase, start, composition)
      // Short, damped room reflections retain the attack of each pluck.
      for (const [i, time] of [0.079, 0.139, 0.233, 0.377, 0.611].entries()) {
        const tap = ctx.createDelay(1)
        tap.delayTime.value = time
        dry.connect(tap)
        tap.connect(filter(gain(room, 0.31 * 0.72 ** i), 3600 - i * 570))
      }
      return (a, b, c, tempo) => {
        play(a, tempo, b)
        set(room.gain, c / 100)
      }
    }
    case '싱잉볼': {
      if (pattern) return melody(ctx, kind, pattern, out, phase, start, composition)
      // The envelope loops once per strike. Pitch changes never change its clock.
      const envelope = ctx.createBuffer(1, 8000, 8000)
      const shape = envelope.getChannelData(0)
      for (let i = 0; i < shape.length; i++) {
        const t = i / shape.length
        shape[i] = Math.min(1, t * 350, (1 - t) * 25) * Math.exp(-4.6 * t)
      }
      const strike = ctx.createBufferSource()
      strike.buffer = envelope
      strike.loop = true
      strike.playbackRate.value = 0.1
      const ring = gain(out, 0)
      strike.connect(ring.gain)
      strike.start(now)
      start(strike)
      const resonance = gain(ring, 0.52)
      const root = tone(220, gain(ring, 0.16))
      const upper = tone(220 * 2.69, gain(resonance, 0.105))
      const beat = tone(221.7, gain(resonance, 0.088))
      const shimmer = tone(220 * 4.81, gain(resonance, 0.035))
      return (a, b, c) => {
        const f = 220 * 2 ** (a / 12)
        set(root, f)
        set(upper, f * 2.69)
        set(beat, f + 1.7)
        set(shimmer, f * 4.81)
        set(strike.playbackRate, 1 / b)
        set(resonance.gain, c * 0.01)
      }
    }
    case '목탁': {
      let started = false
      const source = ctx.createBufferSource()
      source.buffer = bank.moktak(ctx)
      source.loop = true
      const split = ctx.createChannelSplitter(2)
      const resonance = gain(out)
      source.connect(split)
      split.connect(out, 0)
      split.connect(resonance, 1)
      // Additional mallet taps follow the main hit within the same beat.
      for (let i = 1; i <= pattern; i++) {
        const tap = ctx.createDelay(1)
        tap.delayTime.value = i === 1 ? 0.235 : 0.46
        split.connect(tap, 0)
        resonance.connect(tap)
        tap.connect(filter(gain(out, i === 1 ? 0.63 : 0.45), i === 1 ? 2500 : 1700))
      }
      return (pitch, interval, ring) => {
        const speed = 2 ** (pitch / 12)
        source.loopEnd = interval * speed
        source.playbackRate.setValueAtTime(speed, ctx.currentTime)
        set(resonance.gain, ring / 100)
        if (!started) {
          started = true
          // Resume on the routine's beat. Switching to this sound or
          // starting a preview should always give immediate feedback.
          source.start(ctx.currentTime, (phase % interval) * speed)
          start(source)
        }
      }
    }
    case '앰비언트 패드': {
      const base = gain(out, pattern ? 0.54 : 0.8)
      const play = pattern ? melody(ctx, kind, pattern, out, phase, start, composition) : undefined
      const chord = gain(base, 0.5)
      const swell = sway(base, 0.18, 12)
      // Keep upper harmonics on the root bus so small speakers still
      // reproduce the pad at -12 semitones with the chord turned off.
      const partial = (bus: GainNode, ratio: number, amplitude: number) => ({
        ratio,
        frequency: tone(130.81 * ratio, gain(bus, amplitude)),
      })
      const voices = [
        partial(base, 1, 0.081),
        partial(base, 1.002, 0.021),
        partial(base, 2, 0.081),
        partial(base, 3, 0.066),
        partial(base, 4, 0.061),
        partial(base, 6, 0.042),
        partial(base, 8, 0.024),
        partial(chord, 1.5, 0.058),
        partial(chord, 2.5, 0.049),
        partial(chord, 5, 0.034),
      ]
      return (a, b, c, tempo) => {
        play?.(a, tempo)
        const root = 130.81 * 2 ** (a / 12)
        for (const { frequency, ratio } of voices) set(frequency, root * ratio)
        set(chord.gain, b * 0.01)
        set(swell.depth, c * 0.003)
        set(swell.rate, 0.04 + c * 0.001)
      }
    }
  }
}
