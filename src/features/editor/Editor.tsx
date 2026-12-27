import { Preview } from './Preview'
import { StepEditor } from './StepEditor'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react'
import { categories, type Category, type Routine, type Cue } from '../../core/types'
import { AmbienceControls } from '../ambience/AmbienceControls'
import { step, time } from '../../core/catalog'
import { duration, validate } from '../../core/timer/timeline'
import { VoicePicker } from '../routines/VoicePicker'
import { SignalControls } from '../routines/SignalControls'
import { guideFor, setVoice } from '../../core/speech/guides'
import { Modal, type DataProps } from '../../shared/ui'
import { Num } from './Num'
import { type Pick, type Mutate, swap } from './editorModel'
import './editor.css'

type Props = DataProps & {
  source: Routine
  custom: boolean
  onSave: (r: Routine) => void
  onClose: () => void
  toast: string
}

export default function Editor({ source, custom, onSave, onClose, toast, ...data }: Props) {
  const [r, replace] = useState<Routine>(() => ({
    ...structuredClone(source),
    id: custom ? source.id : crypto.randomUUID(),
  }))
  const [pick, choose] = useState<Pick>()
  const [preview, setPreview] = useState<{ at: number; until: number }>()
  const dirty = useRef(false)
  const [error, warn] = useState('')
  const [opened, setOpened] = useState('0-0')
  const endRef = useRef<HTMLDivElement>(null)
  function change(mutate: Mutate) {
    dirty.current = true
    warn('')
    replace((old) => {
      const copy = structuredClone(old)
      mutate(copy)
      return copy
    })
  }
  const close = () => {
    if (!dirty.current || confirm('저장하지 않은 변경 사항을 버리고 닫을까요?')) onClose()
  }
  const check = (preview = false) => {
    const message =
      validate(preview ? { ...r, name: '안내 미리 듣기' } : r, data.lib.sounds) ||
      (!preview && r.blocks.some((b) => b.steps.some((s) => s.cues.some((c) => !c.soundId && !c.text.trim())))
        ? '비어 있는 안내에 문구를 입력하거나 음성을 선택해 주세요.'
        : '')
    warn(message)
    return !message
  }
  const save = () => {
    if (check()) onSave({ ...r, name: r.name.trim() })
  }
  const attach = (clip: Cue) => {
    if (!pick) return
    change((d) => {
      const s = d.blocks[pick.block].steps[pick.index]
      const target =
        pick.cue < 0
          ? s.cues.find((c) => !c.soundId && !c.guideId && (!clip.guideId || !c.text.trim()))
          : s.cues[pick.cue]
      if (target) setVoice(target, clip)
      else {
        const offset = s.cues.reduce((end, c) => {
          if (c.fromEnd) return end
          const sound = guideFor(c) ?? data.lib.sounds.find((t) => t.id === c.soundId)
          return Math.max(end, c.offset + Math.ceil(sound?.seconds || 1))
        }, 0)
        s.cues.push({ ...clip, offset })
      }
      d.voiceEnabled = true
    })
    choose(undefined)
  }
  const addBlock = () => {
    const index = r.blocks.length
    change((d) => d.blocks.push({ steps: [step('새 구간', 60)], repeat: 1 }))
    setOpened(index + '-0')
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'nearest' }))
  }
  const move = (i: number, dir: number) => {
    change((d) => swap(d.blocks, i, dir))
    setOpened(i + dir + '-0')
  }
  return (
    <Modal
      title={custom ? '루틴 편집' : source.name ? '내 루틴으로 복사' : '루틴 만들기'}
      kind="editor"
      onClose={close}
      toast={toast}
    >
      <div className="pad stack">
        <div className="row">
          <label className="field grow">
            루틴 이름
            <input
              placeholder="예. 나의 아침 루틴"
              maxLength={48}
              value={r.name}
              onChange={(e) => change((d) => (d.name = e.target.value))}
            />
          </label>
          <label className="field">
            종류
            <select
              value={r.category}
              onChange={(e) =>
                change((d) => {
                  d.category = e.target.value as Category
                  if (d.category === '수면') {
                    d.chimes = d.endBell = false
                  }
                })
              }
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <AmbienceControls
          mode="editor"
          value={r}
          onChange={(v) => change((d) => Object.assign(d, v))}
          volume={r.levels.bg}
          onVolume={(level) => change((d) => (d.levels.bg = level))}
          blocked={!!pick || !!preview}
        />
        <div className="row">
          <h3>구간 편집</h3>
          <span className="help">휴식은 집중 시간에서 제외됩니다.</span>
        </div>
        {r.blocks.map((b, i) => (
          <div className="block" key={i}>
            <div className="row block-head">
              <span>구간 {i + 1}</span>
              <div className="tools">
                <Num
                  n={b.repeat}
                  max={1000}
                  set={(n) => change((d) => (d.blocks[i].repeat = n))}
                  label="회 반복"
                />
                <button className="icon-btn" aria-label="구간 위로" disabled={!i} onClick={() => move(i, -1)}>
                  <ArrowUp size={16} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="구간 아래로"
                  disabled={i === r.blocks.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="구간 삭제"
                  disabled={r.blocks.length === 1}
                  onClick={() => {
                    change((d) => d.blocks.splice(i, 1))
                    setOpened('')
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {b.steps.map((_, j) => (
              <StepEditor
                key={j}
                {...{ r, i, j, opened, setOpened, change, choose }}
                sounds={data.lib.sounds}
                preview={(range) => {
                  if (check(true)) setPreview(range)
                }}
              />
            ))}
            <button
              className="text-btn append"
              onClick={() => {
                change((d) => d.blocks[i].steps.push(step('휴식', 20, '', undefined, true)))
                setOpened(i + '-' + b.steps.length)
              }}
            >
              <Plus size={15} />
              같이 반복할 구간 추가
            </button>
          </div>
        ))}
        <div ref={endRef} className="stack">
          <button className="btn" onClick={addBlock}>
            <Plus size={17} />
            구간 추가
          </button>
        </div>
        <div className="row">
          <h3>소리 설정</h3>
          <div className="field">
            끝에서 서서히 무음
            <Num label="초" n={r.fade} set={(n) => change((d) => (d.fade = n))} />
          </div>
        </div>
        <label>
          <input
            type="checkbox"
            checked={r.voiceEnabled !== false}
            onChange={(e) => change((d) => (d.voiceEnabled = e.target.checked))}
          />{' '}
          안내 음성
        </label>
        {r.category === '수면' ? (
          <p className="help">수면 루틴은 알림 없이 조용히 끝나요.</p>
        ) : (
          <SignalControls value={r} onChange={(props) => change((d) => Object.assign(d, props))} />
        )}
        {(['voice', 'bell'] as const).map((k, i) => (
          <label className="row level" key={k}>
            {['목소리', '신호음'][i]}
            <input
              className="grow"
              type="range"
              value={r.levels[k]}
              onChange={(e) => change((d) => (d.levels[k] = +e.target.value))}
            />
            <span>{r.levels[k]}%</span>
          </label>
        ))}
      </div>
      <div className="modal-actions edit-footer">
        {error && (
          <p className="danger" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          <strong>총 {time(duration(r))}</strong>
          <button className="btn primary" onClick={save}>
            <Check size={17} />
            루틴 저장
          </button>
        </div>
      </div>
      {pick && (
        <VoicePicker
          {...data}
          category={r.category}
          defaultTab={pick.tab}
          onClose={() => choose(undefined)}
          select={attach}
        />
      )}
      {preview && (
        <Preview
          {...preview}
          r={{ ...r, voiceEnabled: true, name: '안내 미리 듣기' }}
          sounds={data.lib.sounds}
          close={() => setPreview(undefined)}
        />
      )}
    </Modal>
  )
}
