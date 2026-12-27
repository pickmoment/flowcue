import type { Routine, Segment, Sound } from '../types'
import { guideFor, type Clip } from '../speech/guides'
import { cueTime } from './timeline'
import { breathChimesEnabled } from './breathing'

export type ScoreEvent =
  | { kind: 'voice'; at: number; sound: Clip; until: number }
  | { kind: 'bell' | 'tick'; at: number; soft?: boolean }

/** Resolve simultaneous cues once. Voice always has priority over optional tones. */
export function score(r: Routine, segments: Segment[], sounds: Sound[]): ScoreEvent[] {
  const library = new Map(sounds.map((s) => [s.id, s]))
  const events: ScoreEvent[] = []
  const chimes = r.chimes && r.category !== '수면'
  const useBreathStart = breathChimesEnabled(r) && (!r.signal || r.signal === '종소리')
  for (const s of segments) {
    // The rising pair replaces the default bell, including text-only cues at zero.
    const breathStart = useBreathStart && s.breath
    if (chimes) {
      if (!breathStart) events.push({ kind: 'bell', at: s.at })
      if (r.category === '운동') {
        for (let i = 3; i > 0; i--) {
          if (i < s.seconds) events.push({ kind: 'tick', at: s.end - i })
        }
      }
    }
    for (const [i, cue] of s.cues.entries()) {
      const at = s.at + cueTime(s.seconds, cue)
      const sound =
        r.voiceEnabled === false ? undefined : cue.soundId ? library.get(cue.soundId) : guideFor(cue)
      const next = s.cues[i + 1]
      const until = Math.min(
        next ? s.at + cueTime(s.seconds, next) : s.end,
        r.category === '수면' ? (segments.at(-1)?.end ?? 0) - r.fade : Infinity,
      )
      if (sound) events.push({ kind: 'voice', at, sound, until })
      else if (chimes && !(breathStart && at === s.at)) events.push({ kind: 'bell', at })
    }
  }
  events.sort((a, b) => a.at - b.at)
  let voiceEnd = -Infinity
  const result: ScoreEvent[] = []
  for (const event of events) {
    if (event.kind === 'voice') {
      // Remove tones whose tails would mask the beginning of the recording.
      while (result.length) {
        const prev = result[result.length - 1]
        // Attenuate selected percussion when it coincides with speech.
        if (prev.kind === 'bell' && prev.at === event.at && r.signal && r.signal !== '종소리') {
          prev.soft = true
          break
        }
        if (prev.kind === 'voice' || prev.at + (prev.kind === 'tick' ? 0.14 : 1) <= event.at) break
        result.pop()
      }
      voiceEnd = Math.min(event.until, event.at + event.sound.seconds)
    } else if (event.at < voiceEnd || event.at === result.at(-1)?.at) continue
    result.push(event)
  }
  return result
}
