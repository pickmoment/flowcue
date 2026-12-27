import type { ReactNode } from 'react'
import { ChevronDown, PenLine, Play, Trash2 } from 'lucide-react'
import { DetailMix } from './DetailMix'
import { scenes, time, clock } from '../../core/catalog'
import { duration } from '../../core/timer/timeline'
import { Modal, type DataProps } from '../../shared/ui'
import type { Routine } from '../../core/types'
import './detail.css'

type Props = {
  data: DataProps
  close: () => void
  msg: string
  favoriteButton: (r: Routine) => ReactNode
  start: (r: Routine) => void
  edit: (r: Routine) => void

  r: Routine
  detail: (r: Routine) => void
  remove: (r: Routine) => void
  custom: boolean
}
export default function RoutineDetail({
  data,
  r,
  close,
  msg,
  detail,
  remove,
  custom,
  edit,
  start,
  favoriteButton,
}: Props) {
  const { lib } = data
  return (
    <Modal title="루틴 상세" onClose={close} toast={msg}>
      <div
        className="detail-cover"
        style={{
          backgroundImage: 'linear-gradient(0deg,#0a221dc9,transparent),url(' + scenes(r) + ')',
        }}
      >
        <div>
          {r.category}　·　{time(duration(r))}
        </div>
        <h2>{r.name}</h2>
      </div>
      <div className="pad stack">
        <div className="row">
          <h3>재생 설정</h3>
          {favoriteButton(r)}
        </div>
        <DetailMix {...data} routine={r} onChange={detail} />
        <h3>루틴 구성</h3>
        <div className="step-list">
          {r.blocks.map((b, i) => (
            <div key={i}>
              {b.repeat > 1 && <small className="tag">{b.repeat}회 반복</small>}
              {b.steps.map((s, j) => (
                <details key={j}>
                  <summary>
                    <span>{s.name}</span>
                    <span>
                      {time(s.seconds)}
                      <ChevronDown size={15} />
                    </span>
                  </summary>
                  {s.breath && <p>들숨 · 멈춤 · 날숨 · 멈춤　{s.breath.join(' / ')}초</p>}
                  {s.cues.length ? (
                    s.cues.map((c, k) => (
                      <p key={k}>
                        {clock(c.fromEnd ? s.seconds - c.offset : c.offset)}　
                        {c.text || lib.sounds.find((t) => t.id === c.soundId)?.name || '안내'}
                        {c.firstOnly ? ' · 첫 회만' : ''}
                      </p>
                    ))
                  ) : (
                    <p>별도 안내 없음</p>
                  )}
                </details>
              ))}
            </div>
          ))}
        </div>
        {!!r.fade && <p className="help">마지막 {time(r.fade)} 동안 서서히 무음으로 바뀝니다.</p>}
        {r.blocks.some((b) => b.steps.some((s) => s.breath)) && (
          <p className="help">
            어지럽거나 답답하면 즉시 자연 호흡으로 돌아오세요. 운전 중에는 사용하지 마세요.
          </p>
        )}
        <p className="help">
          화면을 잠그면 소리가 멈출 수 있어요. 재생 설정에서 화면 켜짐 유지와 검은 화면 모드를 조절하세요.
        </p>
      </div>
      <div className="modal-actions">
        {custom && (
          <button className="icon-btn danger" aria-label="루틴 삭제" onClick={() => remove(r)}>
            <Trash2 size={19} />
          </button>
        )}
        <button className="btn" onClick={() => edit(r)}>
          <PenLine size={16} />
          {custom ? '편집' : '복사해 편집'}
        </button>
        <button className="btn primary grow" onClick={() => start(r)}>
          <Play size={16} fill="currentColor" />
          시작
        </button>
      </div>
    </Modal>
  )
}
