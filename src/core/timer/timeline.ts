import { validLandscape } from '../audio/ambience'
import { guideFor } from '../speech/guides'
import type { Cue, Routine, Segment, Sound } from '../types'

export function cueTime(seconds: number, cue: Cue) {
  return cue.fromEnd ? seconds - cue.offset : cue.offset
}

export function expand(r: Routine): Segment[] {
  const segments: Segment[] = []
  let at = 0
  r.blocks.forEach(({ repeat, steps }, blockIndex) => {
    if (!Number.isInteger(repeat) || repeat > 1000) return
    for (let round = 1; round <= repeat; round++) {
      steps.forEach((step, stepIndex) => {
        const end = at + step.seconds
        const cues = step.cues
          .filter((cue) => round === 1 || !cue.firstOnly)
          .sort((a, b) => cueTime(step.seconds, a) - cueTime(step.seconds, b))
        segments.push({ ...step, at, end, round, rounds: repeat, blockIndex, stepIndex, cues })
        at = end
      })
    }
  })
  return segments
}

export function duration(r: Routine) {
  return r.blocks.reduce(
    (total, block) => total + block.repeat * block.steps.reduce((seconds, step) => seconds + step.seconds, 0),
    0,
  )
}

function timestamp(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  return String(Math.floor(whole / 60)).padStart(2, '0') + ':' + String(whole % 60).padStart(2, '0')
}

export function validate(r: Routine, sounds: Sound[]): string {
  if (!validLandscape(r.ambience, r.tuning, r.composition, r.trackId)) return '배경음 설정을 확인해 주세요.'
  if (r.trackId && !sounds.some((s) => s.id === r.trackId))
    return '소리함에서 배경 음악을 다시 선택해 주세요.'
  if (!r.name.trim()) return '루틴 이름을 입력해 주세요.'
  if (!r.blocks.length || r.blocks.some((block) => !block.steps.length)) return '구간을 추가해 주세요.'
  if (r.blocks.some((b) => !Number.isInteger(b.repeat) || b.repeat < 1 || b.repeat > 1000)) {
    return '반복 횟수는 1~1,000 사이의 정수로 입력해 주세요.'
  }
  for (const { steps } of r.blocks) {
    for (const { name, seconds, breath } of steps) {
      if (!name.trim()) return '구간 이름을 입력해 주세요.'
      if (!(seconds > 0 && seconds <= 86400))
        return '‘' + name + '’ 길이를 0초 초과 24시간 이하로 설정해 주세요.'
      if (
        breath &&
        (breath.length !== 4 ||
          breath.some((t, i) => !Number.isFinite(t) || t < 0 || (i % 2 === 0 && t === 0)))
      ) {
        return '‘' + name + '’의 들숨과 날숨은 0초보다 길게, 멈춤은 0초 이상으로 설정해 주세요.'
      }
      if (r.category === '운동' && breath && (breath[1] || breath[3]))
        return '운동 중에는 숨을 멈추지 않는 호흡을 선택해 주세요.'
    }
  }
  if (![r.levels.bg, r.levels.voice, r.levels.bell].every((v) => v >= 0 && v <= 100))
    return '음량은 0~100 사이로 설정해 주세요.'
  const total = duration(r)
  if (!(r.fade >= 0 && r.fade <= total)) return '페이드 시간은 0초부터 루틴 전체 길이까지 설정할 수 있어요.'
  const library = new Map(sounds.map((s) => [s.id, s]))
  for (const segment of expand(r)) {
    let previous = -Infinity,
      voiceEnd = 0
    for (const cue of segment.cues) {
      const offset = cueTime(segment.seconds, cue)
      const at = segment.at + offset
      const where = '‘' + segment.name + '’ ' + timestamp(at) + ' '
      if (!(offset >= 0 && offset < segment.seconds))
        return '‘' + segment.name + '’의 안내 시점을 구간 안으로 옮겨 주세요.'
      const sound = cue.soundId ? library.get(cue.soundId) : guideFor(cue)
      if (cue.soundId && !sound) return where + '안내 음성을 다시 선택해 주세요.'
      if (offset < voiceEnd || offset === previous) return where + '안내가 겹쳐요. 시점을 조정해 주세요.'
      previous = offset
      voiceEnd = offset + (sound?.seconds ?? 0)
      if (voiceEnd > segment.seconds)
        return where + '안내가 구간을 넘어가요. 구간을 늘리거나 안내를 앞당겨 주세요.'
      if (
        r.category === '수면' &&
        r.fade &&
        (at >= total - r.fade || segment.at + voiceEnd > total - r.fade)
      ) {
        return where + '안내를 페이드가 시작되기 전으로 옮겨 주세요.'
      }
    }
  }
  return ''
}

/** Account only for played spans. Skips, rewinds and time spent paused move
 * the playhead without crediting study time. A delayed tick may span many steps. */
export class SessionClock {
  private segments: Segment[]
  private anchor = 0
  private origin = 0
  readonly total: number
  position = 0
  index = 0
  running = false
  started: number | null = null
  pauses = 0
  skipped = 0
  elapsed = 0
  focused = 0

  constructor(segments: Segment[]) {
    this.segments = segments
    this.total = segments.at(-1)?.end ?? 0
  }

  play(now: number) {
    if (this.running) return
    this.started ??= now
    this.running = true
    this.anchor = now
    this.origin = this.position
  }

  advance(now: number) {
    if (!this.running) return
    if (this.origin + (now - this.anchor) / 1000 < this.position) {
      this.origin = this.position
      this.anchor = now
    }
    const target = Math.min(this.total, this.origin + (now - this.anchor) / 1000)
    while (this.position < target) {
      const step = this.segments[this.index]
      const end = Math.min(step.end, target)
      const played = end - this.position
      this.elapsed += played
      if (!step.rest) this.focused += played
      this.position = end
      if (end === step.end && this.index < this.segments.length - 1) this.index++
    }
  }

  pause(now: number) {
    if (!this.running) return
    this.advance(now)
    this.running = false
    this.pauses++
  }

  seek(seconds: number, now: number) {
    this.advance(now)
    const target = Math.max(0, Math.min(this.total, seconds))
    const index = this.segments.findIndex((s) => s.end > target)
    const next = index < 0 ? this.segments.length : index
    if (this.started !== null) this.skipped += Math.max(0, next - this.index)
    this.index = Math.min(next, this.segments.length - 1)
    this.position = this.origin = target
    this.anchor = now
  }
}
