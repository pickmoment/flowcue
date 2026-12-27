import { breathing, type BreathPhase } from '../timer/breathing'
import type { Segment } from '../types'

const notes = {
  inhale: [349.23, 523.25],
  exhale: [523.25, 349.23],
  hold: [440],
}

function playPhase(bus: GainNode, phase: BreathPhase, time: number, duration: number) {
  const ctx = bus.context
  const length = Math.min(duration, phase === 'hold' ? 0.46 : 0.85)
  for (const [i, pitch] of notes[phase].entries()) {
    const start = time + i * length * 0.32
    const end = time + length
    const tone = ctx.createOscillator()
    const envelope = ctx.createGain()
    tone.frequency.value = pitch
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(0.085, start + length * 0.065)
    envelope.gain.exponentialRampToValueAtTime(0.0001, end)
    tone.connect(envelope).connect(bus)
    tone.start(start)
    tone.stop(end)
  }
}

/** Schedule only the next few seconds, even for long repeated routines. */
export function createBreathGuide(output: AudioNode, origin: number, segments: Segment[]) {
  const ctx = output.context
  const bus = ctx.createGain()
  bus.connect(output)
  let index = 0
  let next = 0
  return {
    sync(position: number) {
      while (index < segments.length && segments[index].end <= position) index++
      const step = segments[index]
      if (!step?.breath) return
      const elapsed = Math.max(position - step.at, next)
      if (step.at + elapsed > position + 3) return
      const phase = breathing(step.breath, elapsed, step.seconds)
      if (!phase) return
      next = phase.until
      if (next >= step.seconds) {
        index++
        next = 0
      }
      // Seeking into a phase must not replay its earlier signal.
      const start = step.at + phase.at
      if (start >= position) playPhase(bus, phase.phase, origin + start, phase.until - phase.at)
    },
    stop() {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.006)
    },
  }
}
