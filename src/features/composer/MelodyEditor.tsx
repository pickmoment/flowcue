import './composer.css'
import { useContext, useEffect, useRef, useState } from 'react'
import { Delete, Plus, Play, Square, Trash2 } from 'lucide-react'
import { DataContext, Modal } from '../../shared/ui'
import {
  instruments,
  soundscapes,
  isBowl,
  melodic,
  noteLimit,
  values,
  validComposition,
  type Landscape,
  type Instrument,
  type Composition,
} from '../../core/audio/ambience'
import { usePreview } from '../ambience/usePreview'

const labels = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시', '높은 도']
const empty = (): Composition => ({ id: crypto.randomUUID(), name: '', notes: [], beats: [] })
type Props = { value: Landscape; onUse: (v: Landscape) => void; onClose: () => void }
export default function MelodyEditor({ value, onUse, onClose }: Props) {
  const { lib, update } = useContext(DataContext)!
  const [song, setSong] = useState(value.composition ?? empty)
  const [dirty, mark] = useState(false)
  const [instrument, pick] = useState<Instrument>(melodic(value.ambience) ? value.ambience : '앰비언트 패드')
  const [tuning, tune] = useState(value.tuning)
  const settings = values(instrument, tuning)
  const [cursor, focus] = useState(-1)
  const [duration, length] = useState(1)
  const [error, report] = useState('')
  const keyboard = useRef<AudioContext | null>(null)
  const staff = useRef<HTMLDivElement>(null)
  const saved = lib.melodies ?? []
  const stored = saved.find((s) => s.id === song.id)
  const next = { ambience: instrument, tuning, composition: song, trackId: undefined }
  const hasNotes = song.notes.some((n) => n >= 0)
  const preview = usePreview(next, 32, !hasNotes)
  useEffect(
    () => () => {
      void keyboard.current?.close()
    },
    [],
  )
  function feedback(n: number) {
    if (n === -1) return
    try {
      const ctx = (keyboard.current ??= new AudioContext())
      void ctx.resume()
      const start = ctx.currentTime
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      osc.frequency.value = soundscapes[instrument].tune.tonic * 2 ** ((settings[0] + n) / 12)
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.08, start + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.5)
    } catch {
      report('이 브라우저에서 건반 소리를 재생할 수 없어요.')
    }
  }
  function edit(change: (v: Composition) => void) {
    preview.stop()
    const copy = structuredClone(song)
    change(copy)
    setSong(copy)
    mark(true)
    report('')
  }
  function note(n: number) {
    if (cursor < 0 && song.notes.length >= noteLimit) return report('한 멜로디에 64개까지 넣을 수 있어요.')
    const at = cursor < 0 ? song.notes.length : cursor
    edit((s) => {
      s.notes[at] = n
      s.beats[at] = duration
    })
    feedback(n)
    if (cursor < 0)
      requestAnimationFrame(() => {
        if (staff.current) staff.current.scrollTop = staff.current.scrollHeight
      })
    focus(-1)
  }
  function discard() {
    return !dirty || confirm('아직 저장하지 않은 멜로디를 버릴까요?')
  }
  function load(s: Composition) {
    preview.stop()
    setSong(s)
    focus(-1)
    length(1)
    mark(false)
    report('')
  }
  function save() {
    const composition = { ...song, name: song.name.trim() }
    if (!composition.name) return report('멜로디 이름을 입력하세요.')
    if (!validComposition(composition)) return report('한 음 이상 입력하세요.')
    if (!stored || dirty) {
      composition.id = crypto.randomUUID()
      update((prev) => ({ ...prev, melodies: [composition, ...(prev.melodies ?? [])] }))
    }
    onUse({ ...next, composition })
  }
  function remove() {
    if (!confirm('이 멜로디를 목록에서 삭제할까요? 저장된 루틴에 넣은 선율은 유지됩니다.')) return
    update((prev) => ({ ...prev, melodies: prev.melodies?.filter((s) => s.id !== song.id) }))
    load(empty())
  }
  function changeSetting(i: number, v: number) {
    const updated = settings.slice()
    updated[i] = v
    tune({ ...tuning, [instrument]: updated })
  }
  return (
    <Modal
      title="내 멜로디"
      kind="composer"
      onClose={() => {
        if (discard()) onClose()
      }}
    >
      <div className="pad stack">
        {!!saved.length && (
          <div className="row">
            <select
              className="grow"
              aria-label="저장한 멜로디"
              value={stored ? song.id : ''}
              onChange={(e) => {
                if (discard()) load(saved.find((s) => s.id === e.target.value) ?? empty())
              }}
            >
              <option value="">새 멜로디</option>
              {saved.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {stored && (
              <button className="icon-btn danger" aria-label="멜로디 삭제" onClick={remove}>
                <Trash2 size={17} />
              </button>
            )}
          </div>
        )}
        <div className="row">
          <input
            className="grow"
            aria-label="멜로디 이름"
            placeholder="멜로디 이름"
            value={song.name}
            maxLength={48}
            onChange={(e) => edit((s) => (s.name = e.target.value))}
          />
          <select
            aria-label="연주 악기"
            value={instrument}
            onChange={(e) => pick(e.target.value as Instrument)}
          >
            {instruments.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </div>
        <div>
          <div className="row">
            <strong>
              음표 {song.notes.length} / {noteLimit}
            </strong>
            <button
              className="text-btn"
              disabled={!song.notes.length}
              onClick={() => {
                const at = cursor < 0 ? song.notes.length - 1 : cursor
                edit((s) => {
                  s.notes.splice(at, 1)
                  s.beats.splice(at, 1)
                })
                focus(-1)
              }}
            >
              <Delete size={17} />한 음 지우기
            </button>
          </div>
          <div ref={staff} className="score">
            {!song.notes.length && <p className="help">박자를 고른 뒤 건반을 눌러 보세요.</p>}
            {song.notes.map((note, i) => (
              <button
                key={i}
                aria-pressed={cursor === i}
                onClick={() => {
                  if (cursor === i) return focus(-1)
                  focus(i)
                  length(song.beats[i])
                  feedback(note)
                }}
              >
                {labels[note] ?? '쉼'}
                <small>{song.beats[i]}박</small>
              </button>
            ))}
            {cursor !== -1 && (
              <button onClick={() => focus(-1)}>
                <Plus size={15} />
                이어 쓰기
              </button>
            )}
          </div>
          <p className="help">
            {cursor < 0
              ? '입력한 음표를 누르면 음과 길이를 바꿀 수 있어요.'
              : cursor + 1 + '번째 음표를 편집하고 있어요.'}
          </p>
        </div>
        <div className="beats">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              aria-pressed={duration === n}
              onClick={() => {
                length(n)
                if (cursor !== -1) edit((s) => (s.beats[cursor] = n))
              }}
            >
              {n}박
            </button>
          ))}
          <button onClick={() => note(-1)}>쉼표</button>
        </div>
        <div className="piano">
          {labels.map((name, i) => (
            <button
              key={i}
              aria-label={name}
              className={name.includes('♯') ? 'sharp' : ''}
              onClick={() => note(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <div>
          <label className="amb-slider">
            음높이
            <input
              aria-label="멜로디 음높이"
              type="range"
              min={-12}
              max={12}
              value={settings[0]}
              onChange={(e) => changeSetting(0, +e.target.value)}
            />
            <output>{settings[0]}반음</output>
          </label>
          {isBowl(instrument) ? (
            <label className="amb-slider">
              한 박 길이
              <input
                type="range"
                min={4}
                max={16}
                value={settings[1]}
                onChange={(e) => changeSetting(1, +e.target.value)}
              />
              <output>{settings[1]}초</output>
            </label>
          ) : (
            <label className="amb-slider">
              멜로디 속도
              <input
                type="range"
                min={50}
                max={150}
                value={settings[4]}
                onChange={(e) => changeSetting(4, +e.target.value)}
              />
              <output>{settings[4]}%</output>
            </label>
          )}
          <p className="help">
            음높이를 바꾸면 모든 음이 함께 이동합니다.{' '}
            {instrument === '앰비언트 패드' ? '패드의 바탕 화음은 선율에 따라 바뀌지 않아요.' : ''}
          </p>
        </div>
        {stored && dirty && <p className="help">원래 곡을 유지하고 새 멜로디로 저장합니다.</p>}
      </div>
      <div className="modal-actions compose-footer">
        {(error || preview.error) && (
          <p className="danger" role="alert">
            {error || preview.error}
          </p>
        )}
        <div className="row">
          <button className="btn" disabled={!hasNotes} onClick={preview.toggle}>
            {preview.playing ? (
              <>
                <Square size={15} />
                정지
              </>
            ) : (
              <>
                <Play size={15} />
                미리 듣기
              </>
            )}
          </button>
          <button className="btn primary grow" onClick={save}>
            {stored ? (dirty ? '복사해 사용' : '사용하기') : '저장하고 사용'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
