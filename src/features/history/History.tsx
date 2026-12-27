import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Activity,
  BookOpen,
  CalendarDays,
  Clock3,
  Flower2,
  History as HistoryIcon,
  Moon,
  Pencil,
  Target,
  Trash2,
  Wind,
} from 'lucide-react'
import type { Category, Library, Session } from '../../core/types'
import './history.css'

interface HistoryProps {
  lib: Library
  update: (change: (previous: Library) => Library) => void
  notify: (text: string) => void
}

const categoryIcons = {
  명상: Flower2,
  호흡: Wind,
  운동: Activity,
  수면: Moon,
  공부: Target,
  독서: BookOpen,
} satisfies Record<Category, typeof BookOpen>

const calendarDay = new Intl.DateTimeFormat('ko-KR', { weekday: 'short' })
const calendarDate = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' })
const localTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })
const number = new Intl.NumberFormat('ko-KR')
const focusTime = (s: Session) => (['공부', '독서'].includes(s.routine.category) ? s.focused : 0)

function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  if (hours) return `${number.format(hours)}시간 ${minutes % 60}분`
  if (minutes) return `${minutes}분`
  return `${Math.floor(seconds)}초`
}

function dayStart(date: Date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}

function WeeklyActivity({ sessions }: { sessions: Session[] }) {
  const today = new Date()
  const first = dayStart(today, -6)
  const tomorrow = dayStart(today, 1)
  const dailyTime = new Map<number, number>()
  for (const session of sessions) {
    if (session.started < first.getTime() || session.started >= tomorrow.getTime()) continue
    const day = dayStart(new Date(session.started)).getTime()
    dailyTime.set(day, (dailyTime.get(day) ?? 0) + focusTime(session))
  }
  const days = Array.from({ length: 7 }, (_, index) => dayStart(first, index))
  const maximum = Math.max(1, ...dailyTime.values())
  return (
    <section className="history-week" aria-labelledby="history-week-title">
      <div className="history-section-heading">
        <div>
          <h2 id="history-week-title">최근 7일</h2>
          <p>쉬는 구간을 뺀 하루 집중 시간</p>
        </div>
        <span className="history-week-range">
          <CalendarDays size={15} aria-hidden="true" /> {calendarDate.format(first)} –{' '}
          {calendarDate.format(today)}
        </span>
      </div>
      <ol className="history-chart">
        {days.map((day, index) => {
          const seconds = dailyTime.get(day.getTime()) ?? 0
          const label = index === 6 ? '오늘' : calendarDay.format(day)
          const minutes = Math.floor(seconds / 60)
          return (
            <li key={day.getTime()} className={index === 6 ? 'history-chart-today' : undefined}>
              <div className="history-chart-track" aria-hidden="true">
                <div className="history-chart-bar" style={{ height: `${(seconds / maximum) * 100}%` }}>
                  <span>{seconds && !minutes ? '<1' : minutes}분</span>
                </div>
              </div>
              <span aria-hidden="true" className="history-chart-day">
                {label}
              </span>
              <span className="history-sr-only">
                {calendarDate.format(day)} {label}, {duration(seconds)}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function ReadingNote({ session, save }: { session: Session; save: (note: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft === null) return
    save(draft.trim())
    setDraft(null)
  }

  if (draft !== null) {
    return (
      <form className="history-note-form" onSubmit={submit}>
        <label>
          {session.routine.category === '독서' ? '독서 메모' : '루틴 메모'}
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={3}
            placeholder={
              session.routine.category === '독서' ? '마음에 남은 문장이나 다음에 읽을 쪽' : '오늘의 메모'
            }
            autoFocus
          />
        </label>
        <div className="history-note-actions">
          <button type="button" className="btn" onClick={() => setDraft(null)}>
            취소
          </button>
          <button type="submit" className="btn primary">
            저장
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="history-note">
      {session.note && <p>{session.note}</p>}
      <button type="button" className="history-note-edit" onClick={() => setDraft(session.note)}>
        <Pencil size={14} aria-hidden="true" /> {session.note ? '메모 편집' : '메모 남기기'}
      </button>
    </div>
  )
}

function DeleteDialog({
  target,
  cancel,
  confirm,
}: {
  target: Session | 'all'
  cancel: () => void
  confirm: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog?.open) dialog?.showModal()
  }, [])
  const all = target === 'all'
  return (
    <dialog
      ref={dialogRef}
      className="history-dialog"
      aria-labelledby="history-dialog-title"
      aria-describedby="history-dialog-description"
      onClose={cancel}
    >
      <h2 id="history-dialog-title">{all ? '모든 실행 기록을 지울까요?' : '실행 기록을 지울까요?'}</h2>
      <p id="history-dialog-description">
        {all
          ? '실행 기록과 메모가 모두 삭제돼요.'
          : `‘${target.routine.name}’의 실행 기록과 메모가 삭제돼요.`}
      </p>
      <div className="history-note-actions">
        <button type="button" className="btn" onClick={() => dialogRef.current?.close()} autoFocus>
          취소
        </button>
        <button
          type="button"
          className="btn history-danger"
          onClick={() => {
            dialogRef.current?.close()
            confirm()
          }}
        >
          {all ? '모두 지우기' : '지우기'}
        </button>
      </div>
    </dialog>
  )
}

export default function History({ lib, update, notify }: HistoryProps) {
  const [deletion, setDeletion] = useState<Session | 'all' | null>(null)
  const sessions = [...lib.history].sort((first, second) => second.started - first.started)
  const totals = sessions.reduce(
    (sum, session) => ({
      elapsed: sum.elapsed + session.elapsed,
      focused: sum.focused + focusTime(session),
      complete: sum.complete + Number(session.complete),
    }),
    { elapsed: 0, focused: 0, complete: 0 },
  )

  function saveNote(id: string, note: string) {
    update((previous) => ({
      ...previous,
      history: previous.history.map((session) => (session.id === id ? { ...session, note } : session)),
    }))
    notify(note ? '메모를 저장했어요.' : '메모를 지웠어요.')
  }

  function confirmDeletion() {
    if (!deletion) return
    update((previous) => ({
      ...previous,
      history: deletion === 'all' ? [] : previous.history.filter((session) => session.id !== deletion.id),
    }))
    notify(deletion === 'all' ? '모든 실행 기록을 지웠어요.' : '실행 기록을 지웠어요.')
    setDeletion(null)
  }

  if (!sessions.length) {
    return (
      <section className="history-empty">
        <span className="history-empty-icon">
          <HistoryIcon size={29} aria-hidden="true" />
        </span>
        <h2>아직 실행 기록이 없어요</h2>
        <p>루틴을 실행하면 보낸 시간과 독서 메모를 여기서 볼 수 있어요.</p>
        <a href="#/" className="btn primary">
          루틴 둘러보기
        </a>
      </section>
    )
  }

  return (
    <div className="history-page">
      <dl className="history-totals" aria-label="전체 기록 요약">
        <div>
          <dt>
            <HistoryIcon size={16} aria-hidden="true" /> 실행 횟수
          </dt>
          <dd>
            {number.format(sessions.length)}회 <span>{number.format(totals.complete)}회 완료</span>
          </dd>
        </div>
        <div>
          <dt>
            <Clock3 size={16} aria-hidden="true" /> 전체 시간
          </dt>
          <dd>
            {duration(totals.elapsed)} <span>실제로 진행한 시간</span>
          </dd>
        </div>
        <div>
          <dt>
            <Target size={16} aria-hidden="true" /> 집중 시간
          </dt>
          <dd>
            {duration(totals.focused)} <span>공부와 독서</span>
          </dd>
        </div>
      </dl>
      <WeeklyActivity sessions={sessions} />
      <section className="history-log" aria-labelledby="history-log-title">
        <div className="history-section-heading">
          <h2 id="history-log-title">실행 기록</h2>
          <button type="button" className="history-clear" onClick={() => setDeletion('all')}>
            <Trash2 size={15} aria-hidden="true" /> 모두 지우기
          </button>
        </div>
        <ul className="history-entries">
          {sessions.map((session) => {
            const Icon = categoryIcons[session.routine.category]
            const started = new Date(session.started)
            return (
              <li key={session.id} className="history-entry">
                <span className="history-entry-icon">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <div className="history-entry-content">
                  <div className="history-entry-title">
                    <h3>{session.routine.name}</h3>
                    <span className={session.complete ? 'history-complete' : 'history-stopped'}>
                      {session.complete ? '완료' : '중간 종료'}
                    </span>
                  </div>
                  <div className="history-entry-meta">
                    {Number.isFinite(started.getTime()) && (
                      <time dateTime={started.toISOString()}>{localTime.format(started)}</time>
                    )}
                    <span>{session.routine.category}</span>
                    <span>{duration(session.elapsed)} 진행</span>
                    {session.elapsed !== session.focused && focusTime(session) > 0 && (
                      <span>{duration(session.focused)} 집중</span>
                    )}
                  </div>
                  <ReadingNote session={session} save={(note) => saveNote(session.id, note)} />
                </div>
                <button
                  type="button"
                  className="icon-btn history-delete"
                  aria-label={`${session.routine.name} 기록 지우기`}
                  onClick={() => setDeletion(session)}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      </section>
      {deletion && (
        <DeleteDialog target={deletion} cancel={() => setDeletion(null)} confirm={confirmDeletion} />
      )}
    </div>
  )
}
