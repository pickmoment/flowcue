import { Deferred } from '../../shared/Deferred'
import { Sheet } from './Sheet'
import { SeekBar } from './SeekBar'
import { lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AudioLines,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react'
import { cueTime, expand } from '../../core/timer/timeline'
import { breathing } from '../../core/timer/breathing'
import { guideFor } from '../../core/speech/guides'
import { clock, scenes, time } from '../../core/catalog'
import type { Routine, Session, Sound } from '../../core/types'
import { usePlayer } from './usePlayer'
import { useWakeLock } from './useWakeLock'
import type { ScreenSettings } from '../../app/useScreenSettings'
import './player.css'

interface PlayerProps {
  routine: Routine
  screen: ScreenSettings
  sounds: Sound[]
  onFinish: (s: Session) => void
  onClose: () => void
}

const PlaybackSettings = lazy(() => import('./PlaybackSettings'))

export function Player({ routine, sounds, screen, onFinish, onClose }: PlayerProps) {
  const root = useRef<HTMLElement>(null)
  const segments = useMemo(() => expand(routine), [routine])
  const p = usePlayer(routine, sounds, onFinish)
  const warning = useWakeLock(screen.wake && p.running)
  const [sheet, setSheet] = useState<'exit' | 'settings' | null>(null)
  const [hide, setHide] = useState(false)
  const { natural } = p
  const [dim, setDim] = useState(false)
  const [preview, setPreview] = useState<number | null>(null)
  const resume = useRef(false)
  const exercise = routine.category === '운동'
  const total = segments.at(-1)?.end ?? 0
  const position = preview ?? p.position
  const index =
    preview === null
      ? p.index
      : preview >= total
        ? segments.length - 1
        : segments.findIndex((s) => s.end > preview)
  const current = segments[index] ?? segments.at(-1)
  const next = segments[index + 1]

  useLayoutEffect(() => {
    p.play()
  }, [p.play])
  useLayoutEffect(() => {
    if (!dim) {
      root.current?.querySelector<HTMLButtonElement>('.ap-play')?.focus({ preventScroll: true })
      return
    }
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!theme) return
    const previous = theme.content
    theme.content = '#000000'
    return () => {
      theme.content = previous
    }
  }, [dim])

  function requestExit() {
    if (!p.started) return onClose()
    resume.current = p.running
    if (p.running) p.pause()
    setSheet('exit')
  }
  function dismiss() {
    if (sheet === 'exit' && resume.current) p.play()
    setSheet(null)
  }
  function previous() {
    p.seek(segments[Math.max(p.index - 1, 0)].at)
  }
  function forward() {
    p.seek(segments[p.index + 1]?.at ?? total)
  }
  const toggle = p.running ? p.pause : p.play

  // The host dialog owns the browser's Escape / back action. A nested sheet
  // handles its own cancel event before the player can receive another.
  useEffect(() => {
    const host = root.current?.closest('dialog')
    function cancel(event: Event) {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (dim) setDim(false)
      else if (!sheet) requestExit()
    }
    function keyboard(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!event.repeat) {
          if (sheet) dismiss()
          else if (dim) setDim(false)
          else requestExit()
        }
        return
      }
      if (
        sheet ||
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.target instanceof HTMLInputElement
      )
        return
      if (dim) {
        event.preventDefault()
        setDim(false)
        return
      }
      if (event.key === 'ArrowLeft') previous()
      else if (event.key === 'ArrowRight') forward()
      else if (event.key.toLowerCase() === 'm') p.toggleMute()
      else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) toggle()
      else return
      event.preventDefault()
    }
    host?.addEventListener('cancel', cancel)
    window.addEventListener('keydown', keyboard)
    return () => {
      host?.removeEventListener('cancel', cancel)
      window.removeEventListener('keydown', keyboard)
    }
  }, [p.running, p.started, p.index, dim, sheet, onClose])

  const canDim = screen.black && p.running && !sheet && !dim && preview === null
  useEffect(() => {
    const el = root.current
    if (!el || !canDim) return
    let timer: number
    const reset = () => {
      window.clearTimeout(timer)
      if (!document.hidden) timer = window.setTimeout(() => setDim(true), screen.delay * 1000)
    }
    reset()
    const events = ['pointerdown', 'pointermove', 'wheel', 'click', 'keydown']
    for (const name of events) el.addEventListener(name, reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      window.clearTimeout(timer)
      for (const name of events) el.removeEventListener(name, reset)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [canDim, screen.delay])

  if (!current) return <button onClick={onClose}>닫기</button>
  const elapsed = position - current.at
  const remaining = Math.ceil(current.end - position)
  const breath = current.breath && !natural ? breathing(current.breath, elapsed, current.seconds) : undefined
  const cue = current.cues.filter((c) => cueTime(current.seconds, c) <= elapsed).at(-1)
  const sound = cue?.soundId ? sounds.find((s) => s.id === cue.soundId) : cue && guideFor(cue)
  const speaking =
    sound &&
    cue &&
    routine.voiceEnabled !== false &&
    p.levels.voice > 0 &&
    ('text' in sound ? p.reading : elapsed - cueTime(current.seconds, cue) < sound.seconds) &&
    !p.muted &&
    p.running
  const countdown = exercise && remaining <= 3 && !hide
  const number = countdown ? String(remaining) : clock(remaining)
  const arc = hide ? 0 : Math.max(0, Math.min(1, elapsed / current.seconds))
  const stage =
    current.rounds > 1
      ? current.round + ' / ' + current.rounds + (exercise ? ' 세트' : ' 회')
      : breath
        ? breath.round + ' / ' + breath.rounds + ' 회'
        : index + 1 + ' / ' + segments.length + ' 구간'
  const label = breath?.label ?? (natural && current.breath ? '자연 호흡' : current.name)
  const nextLabel = next ? next.name : '루틴 완료'
  const cueText = natural && current.breath ? '편안한 속도로 자유롭게 호흡하세요.' : cue?.text || sound?.name

  return (
    <section ref={root} className="ap-player" aria-label={routine.name}>
      <div
        className="ap-image"
        aria-hidden="true"
        style={{ backgroundImage: 'url("' + scenes(routine) + '")' }}
      />
      <div className="ap-content" inert={dim}>
        <div className="ap-head">
          <button className="ap-action" aria-label="루틴 종료" title="루틴 종료" onClick={requestExit}>
            <X />
          </button>
          <h1>{routine.name}</h1>
          <button
            className="ap-action"
            aria-label="재생 설정"
            title="재생 설정"
            onClick={() => setSheet('settings')}
          >
            <SlidersHorizontal size={21} />
          </button>
        </div>
        <span className="ap-reader" aria-live="polite" aria-atomic="true">
          {p.index + 1}번째 구간, {segments[p.index].name}
        </span>
        <div className="ap-body">
          <div className={'ap-dial' + (breath ? ' ap-guided' : '')}>
            <div
              aria-hidden="true"
              className="ap-orb"
              style={{ transform: 'scale(' + (breath?.scale ?? 1) + ')' }}
            />
            <svg className="ap-ring" viewBox="0 0 340 340" aria-hidden="true">
              <circle cx="170" cy="170" r="162" stroke="currentColor" opacity=".32" />
              {!hide && (
                <>
                  <circle
                    cx="170"
                    cy="170"
                    r="162"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="2.5"
                    transform="rotate(-90 170 170)"
                    pathLength="1"
                    strokeDasharray="1"
                    strokeDashoffset={1 - arc}
                  />
                  <circle
                    cx="170"
                    cy="8"
                    r="4.25"
                    fill="currentColor"
                    transform={'rotate(' + arc * 360 + ' 170 170)'}
                  />
                </>
              )}
            </svg>
            <div className={'ap-face' + (hide ? ' ap-quiet' : '')}>
              <strong>{label}</strong>
              {!hide && (
                <div
                  role="timer"
                  aria-label={'구간 남은 시간 ' + time(remaining)}
                  className={
                    'ap-time' + (countdown ? ' ap-countdown' : '') + (number.length > 5 ? ' ap-long' : '')
                  }
                >
                  {number}
                </div>
              )}
              <span>
                {!p.running ? (
                  '일시 정지'
                ) : hide ? null : (
                  <>
                    {stage}
                    {breath && <b> · {breath.remaining}초</b>}
                  </>
                )}
              </span>
            </div>
          </div>
          <div className="ap-guide">
            {cueText && (
              <p>
                {speaking && <AudioLines size={19} />}
                {cueText}
              </p>
            )}
            {current.breath && (
              <button className="ap-natural" onClick={p.toggleNatural}>
                <Wind size={17} />
                {natural ? '호흡 가이드로 돌아가기' : '자연 호흡으로 전환'}
              </button>
            )}
            <div className={'ap-next' + (exercise ? ' ap-next-large' : '')}>
              <span>다음</span>
              <ChevronRight size={15} />
              <strong>{nextLabel}</strong>
              {next && !hide && <span>{time(next.seconds)}</span>}
            </div>
          </div>
        </div>
        <div className="ap-footer">
          {(p.error || warning) && !sheet && (
            <div className="ap-error" role="status">
              {p.error || warning}
            </div>
          )}
          {!hide && <SeekBar {...{ segments, position, total, setPreview }} seek={p.seek} />}
          <div className="ap-controls">
            <button
              className="ap-action"
              onClick={p.toggleMute}
              aria-label={p.muted ? '음소거 해제' : '음소거'}
              title={p.muted ? '음소거 해제' : '음소거'}
            >
              {p.muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              className="ap-action"
              aria-label={p.index ? '이전 구간' : '처음으로'}
              title={p.index ? '이전 구간' : '처음으로'}
              onClick={previous}
            >
              <SkipBack size={25} fill="currentColor" />
            </button>
            <button
              className="ap-action ap-play"
              autoFocus
              onClick={toggle}
              aria-label={p.running ? '일시 정지' : '재생'}
            >
              {p.running ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
            </button>
            <button
              className="ap-action"
              aria-label={next ? '다음 구간' : '루틴 완료'}
              title={next ? '다음 구간' : '루틴 완료'}
              onClick={forward}
            >
              {next ? <SkipForward size={25} fill="currentColor" /> : <Check size={28} />}
            </button>
            <button
              className="ap-action"
              onClick={() => setHide(!hide)}
              aria-label={hide ? '시간 표시' : '시간 숨기기'}
              title={hide ? '시간 표시' : '시간 숨기기'}
            >
              {hide ? <Eye /> : <EyeOff />}
            </button>
          </div>
        </div>
      </div>
      {dim && (
        <button
          autoFocus
          className="ap-dim"
          aria-label="재생 화면으로 돌아가기"
          onClick={() => setDim(false)}
        >
          <span>탭하면 재생 화면으로 돌아가요</span>
        </button>
      )}
      {sheet === 'settings' && (
        <Sheet title="재생 설정" close={dismiss}>
          <Deferred>
            <PlaybackSettings p={p} routine={routine} screen={screen} warning={warning} />
          </Deferred>
        </Sheet>
      )}
      {sheet === 'exit' && (
        <Sheet title="루틴을 종료할까요?" close={dismiss}>
          <p>지금까지 진행한 시간은 기록에 남아요.</p>
          <div className="ap-choices">
            <button onClick={dismiss}>{resume.current ? '계속하기' : '취소'}</button>
            <button onClick={p.stop}>종료하기</button>
          </div>
        </Sheet>
      )}
    </section>
  )
}
