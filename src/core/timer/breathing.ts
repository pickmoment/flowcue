import type { Routine } from '../types'

export function breathChimesEnabled(r: Routine) {
  return r.category !== '수면' && r.chimes && r.breathChimes !== false
}

const phases = ['inhale', 'hold', 'exhale', 'hold'] as const
export type BreathPhase = (typeof phases)[number]

/** Both the dial and the audio scheduler use times relative to the current step. */
export function breathing(pattern: number[], elapsed: number, seconds: number) {
  const cycle = pattern.reduce((a, b) => a + b, 0)
  const round = Math.floor(elapsed / cycle)
  let at = round * cycle
  for (let i = 0; i < pattern.length; i++) {
    const end = at + pattern[i]
    if (elapsed < end) {
      const progress = 0.5 - 0.5 * Math.cos((Math.PI * (elapsed - at)) / pattern[i])
      const until = Math.min(end, seconds)
      return {
        phase: phases[i],
        at,
        until,
        label: ['들이쉬기', '멈추기', '내쉬기', '멈추기'][i],
        remaining: Math.ceil(until - elapsed),
        scale: 0.78 + 0.22 * [progress, 1, 1 - progress, 0][i],
        round: round + 1,
        rounds: Math.ceil(seconds / cycle),
      }
    }
    at = end
  }
}
