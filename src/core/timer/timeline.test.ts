import { describe, expect, it } from 'vitest'
import { score } from './score'
import { breathing, breathChimesEnabled } from './breathing'
import { catalog, getFeatured } from '../catalog'
import { duration, expand, SessionClock, validate } from './timeline'
import { guideCount, guidedCue, setVoice } from '../speech/guides'
import type { Cue, Routine, Sound } from '../types'

const voice: Sound = { id: 'v', name: '마음', seconds: 2, blob: new Blob() }
function sample(cues: Cue[], repeat = 1): Routine {
  return {
    ...getFeatured('reading'),
    blocks: [{ repeat, steps: [{ name: '읽기', seconds: 10, cues }] }],
  }
}

describe('timeline', () => {
  it('plays a quiet wooden signal with guidance and respects silent routines', () => {
    const r: Routine = { ...getFeatured('exhale'), signal: '목탁' }
    const segments = expand(r)
    expect(score(r, segments, [])).toMatchObject([
      { kind: 'bell', soft: true, at: 0 },
      { kind: 'voice', at: 0 },
    ])
    expect(score({ ...r, voiceEnabled: false }, segments, [])).toEqual([{ kind: 'bell', at: 0 }])
    expect(score({ ...r, category: '수면', voiceEnabled: false }, segments, [])).toEqual([])
  })
  it('can run each featured routine without recordings', () => {
    for (const r of catalog) {
      expect(validate(r, []), r.name).toBe('')
      expect(r.ambience).not.toBe('없음')
      expect(guideCount(r)).toBeGreaterThan(0)
      expect(score(r, expand(r), []).some((e) => e.kind === 'voice')).toBe(!['sit', 'story'].includes(r.id))
      expect(expand(r).at(-1)?.end).toBe(duration(r))
    }
  })
  it('replaces guides and recordings without moving the cue or changing the template', () => {
    const template = getFeatured('dawn')
    const r = structuredClone(template)
    const cue = r.blocks[1].steps[0].cues[1]
    setVoice(cue, { soundId: voice.id, text: '', offset: 0 })
    expect(cue.guideId).toBeUndefined()
    expect(score(r, expand(r), [voice]).find((e) => e.at === 150)).toMatchObject({
      kind: 'voice',
      sound: voice,
    })
    setVoice(cue, guidedCue('pace'))
    expect(cue.soundId).toBeUndefined()
    expect(score(r, expand(r), []).find((e) => e.at === 150)).toMatchObject({
      kind: 'voice',
      sound: { id: 'guide:pace' },
    })
    expect(template.blocks[1].steps[0].cues[1].guideId).toBe('return')
    expect(score({ ...r, voiceEnabled: false, chimes: false }, expand(r), [])).toEqual([])
    expect(validate(sample([guidedCue('posture', 8)]), [])).toContain('00:08')
  })
  it('includes the warmup, all sets and the cooldown', () => {
    const r = getFeatured('interval')
    const steps = expand(r)
    expect(steps).toHaveLength(18)
    expect(steps[15]).toMatchObject({ at: 480, end: 520, round: 8, stepIndex: 0, blockIndex: 1 })
    expect(duration(r)).toBe(600)
    expect(
      score(r, steps, [])
        .slice(0, 5)
        .map((e) => e.at),
    ).toEqual([0, 57, 58, 59, 60])
  })
  it('keeps end-relative recordings aligned after edits and suppresses overlapping bells', () => {
    const r = sample(
      [
        { text: '', offset: 2, fromEnd: true, soundId: 'v' },
        { text: '', offset: 0, firstOnly: true, soundId: 'v' },
      ],
      2,
    )
    r.blocks[0].steps[0].seconds = 17
    expect(score(r, expand(r), [voice]).map((e) => [e.at, e.kind])).toEqual([
      [0, 'voice'],
      [15, 'voice'],
      [17, 'bell'],
      [32, 'voice'],
    ])
    expect(r.blocks[0].steps[0].cues[0].fromEnd).toBe(true)
  })
  it('rejects overlap and overrun with a timestamp, allowing adjacent speech', () => {
    const clip = (offset: number) => ({ text: '', offset, soundId: 'v' })
    expect(validate(sample([clip(3), clip(2)]), [voice])).toContain('00:03')
    expect(validate(sample([clip(9)]), [voice])).toContain('00:09')
    expect(validate(sample([clip(2), clip(4)]), [voice])).toBe('')
    expect(validate(sample([clip(2)]), [])).toContain('음성')
  })
  it('disallows cues in the sleep fade and overrides chimes even if enabled', () => {
    const r = sample([{ text: '', offset: 7, soundId: 'v' }], 2)
    r.category = '수면'
    r.fade = 2
    expect(validate(r, [voice])).toContain('페이드')
    r.blocks[0].steps[0].cues[0].firstOnly = true
    expect(validate(r, [voice])).toBe('')
    expect(score(r, expand(r), [voice]).map((e) => e.kind)).toEqual(['voice'])
  })
})

describe('breathing', () => {
  it('skips zero-length holds and clips the final phase to the step', () => {
    const pattern = [4, 0, 6, 0]
    expect(breathing(pattern, 3.99, 12)).toMatchObject({ phase: 'inhale', remaining: 1 })
    expect(breathing(pattern, 4, 12)).toMatchObject({ phase: 'exhale', at: 4, until: 10 })
    expect(breathing(pattern, 10, 12)).toMatchObject({ phase: 'inhale', round: 2, until: 12 })
  })

  it('keeps both holds aligned with the dial', () => {
    const pattern = [3, 2, 5, 1]
    expect([0, 3, 5, 10, 11].map((t) => breathing(pattern, t, 22)?.phase)).toEqual([
      'inhale',
      'hold',
      'exhale',
      'hold',
      'inhale',
    ])
  })

  it('follows the signal settings independently of speech', () => {
    const routine = { ...getFeatured('exhale'), voiceEnabled: false }
    expect(breathChimesEnabled(routine)).toBe(true)
    expect(score(routine, expand(routine), [])).toEqual([])
    expect(score({ ...routine, breathChimes: false }, expand(routine), [])).toEqual([{ kind: 'bell', at: 0 }])
    expect(breathChimesEnabled({ ...routine, breathChimes: false })).toBe(false)
    expect(breathChimesEnabled({ ...routine, chimes: false, breathChimes: true })).toBe(false)
    expect(breathChimesEnabled({ ...routine, category: '수면' })).toBe(false)
  })
})

describe('clock', () => {
  it('keeps moving if the system clock is set back during a session', () => {
    const clock = new SessionClock(expand(getFeatured('reading')))
    clock.play(1000)
    clock.advance(5000)
    clock.advance(3000)
    clock.advance(6000)
    expect(clock.position).toBe(7)
  })
  it('catches up in one tick after being backgrounded and excludes breaks', () => {
    const clock = new SessionClock(expand(getFeatured('study')))
    clock.play(100)
    clock.advance(2_000_100)
    expect(clock).toMatchObject({ focused: 1500, position: 1800, elapsed: 1800, index: 1 })
  })
  it('keeps paused seeks silent and credits only played spans, including rewinds', () => {
    const clock = new SessionClock(expand(getFeatured('study')))
    clock.play(0)
    clock.pause(4000)
    clock.seek(1500, 4700)
    clock.advance(80_000)
    expect(clock).toMatchObject({ position: 1500, running: false, elapsed: 4, skipped: 1, pauses: 1 })
    clock.play(90_000)
    clock.seek(0, 94_000)
    clock.advance(97_000)
    expect(clock).toMatchObject({ started: 0, position: 3, focused: 7, elapsed: 11, skipped: 1 })
  })
})
