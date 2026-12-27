import { ChevronDown, Mic, Plus, Volume2, X } from 'lucide-react'
import { type Routine, type Step, type Sound } from '../../core/types'
import { time } from '../../core/catalog'
import { duration } from '../../core/timer/timeline'
import { guideFor } from '../../core/speech/guides'
import { Num } from './Num'
import { type Pick, type Mutate, swap } from './editorModel'

type StepProps = {
  r: Routine
  i: number
  j: number
  sounds: Sound[]
  change: (mutate: Mutate) => void
  choose: (pick: Pick) => void
  preview: (range: { at: number; until: number }) => void
}
type Props = StepProps & { opened: string; setOpened: (id: string) => void }
export function StepEditor({ opened, setOpened, ...props }: Props) {
  const { r, i, j, change, choose } = props
  const s = r.blocks[i].steps[j]
  const block = r.blocks[i]
  const id = i + '-' + j
  const selected = id === opened
  const edit = (fn: (v: Step) => void) => change((d) => fn(d.blocks[i].steps[j]))
  return (
    <div className="edit-step">
      <button
        aria-expanded={selected}
        className="row toggle-step"
        onClick={() => setOpened(selected ? '' : id)}
      >
        <strong>{s.name || '새 구간'}</strong>
        <span>
          {s.rest ? '휴식 · ' : s.breath ? '호흡 · ' : ''}
          {time(s.seconds)}
          {s.cues.length ? ' · 안내 ' + s.cues.length + '개' : ''}
          <ChevronDown size={16} />
        </span>
      </button>
      {selected && (
        <div className="step-body stack">
          <label className="field">
            구간 이름
            <input value={s.name} maxLength={48} onChange={(e) => edit((v) => (v.name = e.target.value))} />
          </label>
          <div className="wrap">
            <Num
              label="분"
              max={1440}
              n={Math.floor(s.seconds / 60)}
              set={(n) => edit((v) => (v.seconds = n * 60 + (s.seconds % 60)))}
            />
            <Num
              label="초"
              max={59}
              n={s.seconds % 60}
              set={(n) => edit((v) => (v.seconds = 60 * Math.floor(s.seconds / 60) + n))}
            />
            <select
              aria-label="구간 종류"
              value={s.rest ? '휴식' : s.breath ? '호흡' : '일반'}
              onChange={(e) =>
                edit((v) => {
                  v.rest = e.target.value === '휴식'
                  v.breath = e.target.value === '호흡' ? [4, 0, 6, 0] : undefined
                })
              }
            >
              <option>일반</option>
              <option>호흡</option>
              <option>휴식</option>
            </select>
          </div>
          {s.breath && (
            <div className="stack">
              <div className="wrap">
                {s.breath.map((n, k) => (
                  <Num
                    key={k}
                    label={['들숨', '멈춤', '날숨', '멈춤'][k] + '(초)'}
                    max={60}
                    n={n}
                    set={(n) => edit((v) => (v.breath![k] = n))}
                  />
                ))}
              </div>
              <p className="help">
                한 주기 {time(s.breath.reduce((a, b) => a + b, 0))} · 멈춤은 0초로 끌 수 있어요. 어지러우면
                자연 호흡으로 돌아오세요.
              </p>
            </div>
          )}

          {s.cues.length > 0 && <CueList {...props} edit={edit} />}
          <div className="wrap">
            <button
              className="btn"
              onClick={() => edit((v) => v.cues.push({ text: '', read: true, offset: 0 }))}
            >
              <Plus size={16} />
              안내 추가
            </button>
            <button className="btn" onClick={() => choose({ block: i, index: j, cue: -1 })}>
              <Volume2 size={16} />
              기본 멘트
            </button>
            <button className="btn" onClick={() => choose({ block: i, index: j, cue: -1, tab: 'record' })}>
              <Mic size={16} />내 목소리
            </button>
          </div>
          {block.steps.length > 1 && (
            <div className="wrap">
              <button
                className="text-btn"
                disabled={!j}
                onClick={() => {
                  change((d) => swap(d.blocks[i].steps, j, -1))
                  setOpened(i + '-' + (j - 1))
                }}
              >
                앞으로
              </button>
              <button
                className="text-btn"
                disabled={j === block.steps.length - 1}
                onClick={() => {
                  change((d) => swap(d.blocks[i].steps, j, 1))
                  setOpened(i + '-' + (j + 1))
                }}
              >
                뒤로
              </button>
              <button
                className="text-btn danger"
                onClick={() => change((d) => d.blocks[i].steps.splice(j, 1))}
              >
                세부 구간 삭제
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function CueList({
  r,
  i,
  j,
  sounds,
  choose,
  change,
  preview,
  edit,
}: StepProps & { edit: (fn: (v: Step) => void) => void }) {
  const block = r.blocks[i]
  const s = block.steps[j]
  const start =
    r.blocks.slice(0, i).reduce((n, b) => n + b.steps.reduce((a, x) => a + x.seconds, 0) * b.repeat, 0) +
    block.steps.slice(0, j).reduce((n, x) => n + x.seconds, 0)
  return (
    <>
      {s.cues.map((c, k) => {
        const guide = guideFor(c)
        const sound = guide ?? sounds.find((t) => t.id === c.soundId)
        const when = start + (c.fromEnd ? s.seconds - c.offset : c.offset)
        return (
          <div className="cue stack" key={k}>
            <div className="row">
              <strong>안내 {k + 1}</strong>
              <button
                className="icon-btn"
                aria-label="안내 삭제"
                onClick={() => edit((v) => v.cues.splice(k, 1))}
              >
                <X size={17} />
              </button>
            </div>
            {guide && c.guideId ? (
              <p>{guide.text}</p>
            ) : (
              <input
                aria-label="안내 문구"
                value={c.text}
                placeholder="안내할 문구를 입력하세요"
                maxLength={180}
                onChange={(e) => edit((v) => (v.cues[k].text = e.target.value))}
              />
            )}
            {!c.soundId && !c.guideId && (
              <label>
                <input
                  type="checkbox"
                  checked={!!c.read}
                  onChange={(e) =>
                    change((d) => {
                      d.blocks[i].steps[j].cues[k].read = e.target.checked
                      if (e.target.checked) d.voiceEnabled = true
                    })
                  }
                />{' '}
                기기 TTS로 읽기
              </label>
            )}
            <div className="wrap">
              <select
                aria-label="안내 시점"
                value={c.fromEnd ? 'end' : 'start'}
                onChange={(e) =>
                  edit((v) => {
                    const end = e.target.value === 'end'
                    v.cues[k].fromEnd = end
                    if (end && !c.offset) v.cues[k].offset = Math.min(5, s.seconds)
                  })
                }
              >
                <option value="start">시작 후</option>
                <option value="end">종료 전</option>
              </select>
              <Num label="초" n={c.offset} set={(n) => edit((v) => (v.cues[k].offset = n))} />
              {block.repeat > 1 && (
                <label>
                  <input
                    type="checkbox"
                    checked={!!c.firstOnly}
                    onChange={(e) => edit((v) => (v.cues[k].firstOnly = e.target.checked))}
                  />{' '}
                  첫 회만
                </label>
              )}
            </div>
            <div className="wrap">
              <button
                className="btn"
                onClick={() => choose({ block: i, index: j, cue: k, tab: c.soundId ? 'record' : 'guide' })}
              >
                <Mic size={16} />
                {sound
                  ? guide
                    ? '안내 변경 · 기기 TTS'
                    : sound.name + ' · ' + time(Math.ceil(sound.seconds))
                  : '음성 선택 또는 녹음'}
              </button>
              {sound && (
                <button
                  className="text-btn"
                  onClick={() =>
                    edit((v) => {
                      delete v.cues[k].soundId
                      delete v.cues[k].guideId
                      delete v.cues[k].read
                    })
                  }
                >
                  음성 해제
                </button>
              )}
            </div>
            {sound && (
              <div className="wrap">
                <button
                  className="text-btn"
                  onClick={() => {
                    preview({
                      at: Math.max(0, when - 2),
                      until: Math.min(duration(r), when + (guide ? sound.seconds * 1.8 : sound.seconds) + 1),
                    })
                  }}
                >
                  <Volume2 size={15} />
                  미리 듣기
                </button>
                {!guide && (
                  <button
                    className="text-btn"
                    onClick={() =>
                      edit((v) => {
                        v.seconds = Math.ceil(sound.seconds)
                        v.cues[k].fromEnd = false
                        v.cues[k].offset = 0
                      })
                    }
                  >
                    구간을 음성 길이에 맞추기
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
