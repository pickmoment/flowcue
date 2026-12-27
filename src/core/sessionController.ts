import { PlayerAudio } from './audio/playerAudio'
import { type Landscape } from './audio/ambience'
import type { Levels, Routine, Session, Sound } from './types'
import { expand, SessionClock, validate } from './timer/timeline'

function saveDeadline(clock?: SessionClock) {
  try {
    if (clock?.running)
      sessionStorage.setItem('flowcue.endsAt', String(Date.now() + (clock.total - clock.position) * 1000))
    else sessionStorage.removeItem('flowcue.endsAt')
  } catch {
    // Private browsing can disallow storage. Keep the in-memory timer usable.
  }
}

export function createPlayer(
  r: Routine,
  sounds: Sound[],
  notify: () => void,
  onFinish: (session: Session) => void,
) {
  const segments = expand(r)
  const deadline = r.category === '공부' || r.category === '독서'
  let clock = new SessionClock(segments)
  let levels = { ...r.levels }
  let landscape: Landscape = {
    ambience: r.ambience,
    tuning: r.tuning,
    composition: r.composition,
    trackId: r.trackId,
  }
  let muted = false,
    natural = false,
    wake = false,
    error = ''
  let timer: number | undefined

  function warn(message: string) {
    error = message
    notify()
  }

  const audio = new PlayerAudio(r, segments, sounds, warn)

  function clearTimer() {
    window.clearInterval(timer)
    timer = undefined
    if (deadline) saveDeadline()
  }

  function finish(complete: boolean, ring = false) {
    if (clock.started === null) return
    clearTimer()
    audio.close(ring && !muted ? levels.bell : 0)
    const session = {
      id: crypto.randomUUID(),
      routine: { ...r, ...landscape, levels },
      started: clock.started,
      complete,
      note: '',
      elapsed: Math.round(clock.elapsed),
      focused: Math.round(clock.focused),
      pauses: clock.pauses,
      skipped: clock.skipped,
    }
    clock.running = false
    clock.started = null
    wake = false
    notify()
    onFinish(session)
  }

  function tick() {
    if (!clock.running) return
    const before = clock.position
    clock.advance(Date.now())
    if (clock.position >= clock.total) {
      finish(true, clock.total - before < 0.5)
      return
    }
    audio.sync(clock.position, levels, muted)
    notify()
  }

  function visible() {
    if (!clock.running || document.hidden) return
    tick()
    if (clock.running) audio.unlock()
  }

  function play() {
    if (clock.running) return
    if (clock.started === null) {
      const problem = validate(r, sounds)
      if (problem) return warn(problem)
      if (clock.position === clock.total || clock.elapsed > 0) clock = new SessionClock(segments)
    }
    error = ''
    audio.unlock()
    clock.play(Date.now())
    if (deadline) saveDeadline(clock)
    timer = window.setInterval(tick, 40)
    audio.sync(clock.position, levels, muted, true)
    notify()
  }

  function pause() {
    if (!clock.running) return
    clock.pause(Date.now())
    if (clock.position >= clock.total) return finish(true)
    clearTimer()
    audio.cancel()
    notify()
  }

  function seek(seconds: number) {
    if (!Number.isFinite(seconds) || !segments.length) return
    audio.cancel()
    clock.seek(seconds, Date.now())
    if (clock.position >= clock.total && clock.started !== null) return finish(true)
    if (deadline) saveDeadline(clock)
    if (clock.running) audio.sync(clock.position, levels, muted)
    notify()
  }

  function stop() {
    clock.advance(Date.now())
    finish(false)
  }

  function toggleMute() {
    muted = !muted
    audio.mix(levels, muted)
    notify()
  }

  function toggleNatural() {
    natural = !natural
    audio.setNatural(natural)
    notify()
  }

  function setLevels(value: Levels) {
    levels = value
    audio.mix(levels, muted)
    notify()
  }

  function setLandscape(next: Landscape) {
    landscape = next
    audio.changeBackground(next)
    notify()
  }

  function toggleWake() {
    if (!navigator.wakeLock) return warn('이 브라우저에서는 화면 켜짐 유지를 지원하지 않아요.')
    wake = !wake
    error = ''
    notify()
  }

  return {
    snapshot: () => ({
      position: clock.position,
      index: clock.index,
      running: clock.running,
      started: clock.started !== null,
      muted,
      natural,
      toggleNatural,
      reading: audio.reading,
      levels,
      landscape,
      setLandscape,
      wake,
      error,
      play,
      pause,
      seek,
      stop,
      toggleMute,
      setLevels,
      toggleWake,
    }),
    wakeDenied() {
      wake = false
      warn('화면 켜짐 유지가 해제됐어요. 기기의 배터리와 권한 설정을 확인해 주세요.')
    },
    mount() {
      document.addEventListener('visibilitychange', visible)
      window.addEventListener('pageshow', visible)
      return () => {
        document.removeEventListener('visibilitychange', visible)
        window.removeEventListener('pageshow', visible)
        clearTimer()
        audio.close()
      }
    },
  }
}
