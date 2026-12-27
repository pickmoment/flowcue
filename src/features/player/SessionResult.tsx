import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { time, voiceCount } from '../../core/catalog'
import { Modal, type DataProps } from '../../shared/ui'
import type { Routine, Session } from '../../core/types'
import './result.css'

type Props = {
  data: DataProps
  close: () => void
  msg: string
  favoriteButton: (r: Routine) => ReactNode
  start: (r: Routine) => void
  edit: (r: Routine) => void

  s: Session
}
export function SessionResult({ data, s, close, msg, edit, start, favoriteButton }: Props) {
  const { lib, update } = data
  return (
    <Modal title={s.complete ? '루틴 완료' : '루틴 종료'} onClose={close} toast={msg}>
      <div className="pad stack">
        <div className="result">
          <div className="check">
            <Check />
          </div>
          <h2>{s.routine.name}</h2>
          <p>
            {time(Math.round(s.elapsed))} 진행
            {s.routine.category === '공부' || s.routine.category === '독서'
              ? ' · 집중 ' + time(Math.round(s.focused))
              : ''}
          </p>
        </div>
        <label className="field">
          {s.routine.category === '독서' ? '기억에 남는 문장이나 다음에 읽을 쪽' : '오늘의 메모'}
          <textarea
            placeholder="기록에 자동으로 저장됩니다."
            defaultValue={s.note}
            onChange={(e) => {
              const note = e.target.value
              update((l) => ({
                ...l,
                history: l.history.map((h) => (h.id === s.id ? { ...h, note } : h)),
              }))
            }}
          />
        </label>
        {s.complete && !voiceCount(s.routine) && lib.history.filter((h) => h.complete).length === 1 && (
          <button className="btn" onClick={() => edit(s.routine)}>
            다음엔 내 목소리로 시작하기
          </button>
        )}
        <div className="row">
          {favoriteButton(s.routine)}
          <button className="btn" onClick={() => start(s.routine)}>
            다시 시작
          </button>
          <button className="btn primary grow" onClick={close}>
            마치기
          </button>
        </div>
      </div>
    </Modal>
  )
}
