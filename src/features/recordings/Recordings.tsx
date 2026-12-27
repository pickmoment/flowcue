import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AudioLines, Download, Mic, Pencil, Play, Square, Trash2, Upload } from 'lucide-react'
import type { Sound } from '../../core/types'
import { routinesUsingSound, deleteSound } from '../../core/storage/soundFiles'
import { usePlayback } from '../../shared/usePlayback'
import { downloadAudio, acceptedAudio } from './audioFiles'
import { useRecorder } from './useRecorder'
import { TrimSound } from './TrimSound'
import type { DataProps } from '../../shared/ui'
import '../../shared/soundControls.css'
import './sounds.css'

interface RecordingProps extends DataProps {
  onBusy?: (busy: boolean) => void
  onPick?: (sound: Sound) => void
}
function clock(seconds: number): string {
  const total = Math.floor(Math.max(0, seconds))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function clipTime(seconds: number): string {
  if (seconds >= 1) return clock(seconds)
  return `${new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(seconds)}초`
}
export default function Recordings({ onBusy, lib, update, notify, onPick }: RecordingProps) {
  const [message, setMessage] = useState('')
  const [usedBy, setUsedBy] = useState('')
  const [rename, setRename] = useState<{ id: string; name: string } | null>(null)
  const [trimId, setTrimId] = useState('')
  const [remove, setRemove] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const playback = usePlayback(setMessage)

  const { capture, draft, setDraft, elapsed, busy, importSound, startRecording, stopRecording } = useRecorder(
    () => {
      playback.stop()
      setTrimId('')
    },
    setMessage,
  )
  useEffect(() => onBusy?.(busy || !!draft || !!trimId), [busy, draft, trimId, onBusy])
  function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft?.name.trim()) return
    const sound = { ...draft, name: draft.name.trim() }
    update((previous) => ({ ...previous, sounds: [sound, ...previous.sounds] }))
    playback.stop()
    setDraft(null)
    notify(lib.sounds.length ? '소리를 저장했어요.' : '소리를 저장했어요. 설정에서 백업할 수 있어요.')
    onPick?.(sound)
  }

  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rename?.name.trim()) return
    const { id, name } = rename
    update((previous) => ({
      ...previous,
      sounds: previous.sounds.map((sound) => (sound.id === id ? { ...sound, name: name.trim() } : sound)),
    }))
    setRename(null)
    notify('소리 이름을 바꿨어요.')
  }

  function removeSound(sound: Sound) {
    if (playback.playing === sound.id) playback.stop()
    update((previous) => deleteSound(previous, sound.id))
    setRemove('')
    notify('소리를 삭제했어요.')
  }

  function playButton(sound: Sound) {
    const playing = playback.playing === sound.id
    return (
      <button
        type="button"
        className="icon-btn sounds-play"
        aria-label={`${sound.name} ${playing ? '미리 듣기 정지' : '미리 듣기'}`}
        title={playing ? '미리 듣기 정지' : '미리 듣기'}
        disabled={capture === 'requesting' || capture === 'recording' || Boolean(trimId)}
        onClick={() => playback.toggle(sound)}
      >
        {playing ? <Square size={15} /> : <Play size={17} />}
      </button>
    )
  }

  return (
    <section className="sounds-panel" aria-label={onPick ? '안내에 넣을 소리 선택' : '소리함'}>
      <div className="sounds-actions">
        {capture === 'recording' ? (
          <button type="button" className="btn sounds-stop" onClick={stopRecording}>
            <Square size={16} /> 녹음 중지 <span>{clock(elapsed)}</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn primary"
            disabled={busy || Boolean(draft)}
            onClick={() => void startRecording()}
          >
            <Mic size={17} /> 직접 녹음
          </button>
        )}
        <button
          type="button"
          className="btn"
          disabled={busy || Boolean(draft)}
          onClick={() => fileInput.current?.click()}
        >
          <Upload size={17} /> 파일 가져오기
        </button>
        <input ref={fileInput} type="file" accept={acceptedAudio} onChange={importSound} hidden />
      </div>
      {capture === 'requesting' && (
        <p className="sounds-message" role="status">
          마이크 권한을 기다리는 중이에요.
        </p>
      )}
      {capture === 'checking' && (
        <p className="sounds-message" role="status">
          소리 파일을 확인하고 있어요.
        </p>
      )}
      {message && (
        <p className="sounds-message sounds-error" role="alert">
          {message}
        </p>
      )}
      {draft && (
        <form className="sounds-draft" onSubmit={saveDraft}>
          <div className="sounds-draft-preview">
            {playButton(draft)}
            <div>
              <strong>미리 듣기</strong>
              <span className="sounds-meta">{clipTime(draft.seconds)}</span>
            </div>
          </div>
          <label className="sounds-field">
            소리 이름
            <input
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              required
            />
          </label>
          <div className="sounds-actions">
            <button className="btn primary" disabled={!draft.name.trim()}>
              {onPick ? '저장하고 사용' : '소리 저장'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                playback.stop()
                setDraft(null)
                setMessage('')
              }}
            >
              취소
            </button>
          </div>
        </form>
      )}

      {!lib.sounds.length && !draft && capture === 'idle' && (
        <div className="sounds-empty">
          <span className="sounds-emblem">
            <AudioLines size={25} strokeWidth={1.6} />
          </span>
          <strong>아직 저장된 소리가 없어요</strong>
          <p>직접 녹음하거나 소리 파일을 가져와 루틴에 넣어 보세요.</p>
        </div>
      )}
      {lib.sounds.length > 0 && (
        <ul className="sounds-list">
          {lib.sounds.map((sound) => {
            const routines = routinesUsingSound(lib, sound.id)
            return (
              <li className="sounds-item" key={sound.id}>
                {rename?.id === sound.id ? (
                  <form className="sounds-rename" onSubmit={saveName}>
                    <label className="sounds-field">
                      소리 이름
                      <input
                        autoFocus
                        value={rename.name}
                        required
                        onChange={(event) => setRename({ id: sound.id, name: event.target.value })}
                      />
                    </label>
                    <div className="sounds-actions">
                      <button className="btn primary" disabled={!rename.name.trim()}>
                        저장
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          playback.stop()
                          setRename(null)
                          setTrimId(sound.id)
                        }}
                      >
                        구간 자르기
                      </button>
                      <button type="button" className="btn" onClick={() => setRename(null)}>
                        취소
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="sounds-item-main">
                    {playButton(sound)}
                    <div className="sounds-item-label">
                      <strong>{sound.name}</strong>
                      <div className="sounds-meta">
                        {clipTime(sound.seconds)}
                        {!onPick && (
                          <>
                            {' '}
                            <span aria-hidden="true">·</span>{' '}
                            {routines.length ? (
                              <button
                                className="sounds-text-button"
                                type="button"
                                aria-expanded={usedBy === sound.id}
                                onClick={() => setUsedBy(usedBy === sound.id ? '' : sound.id)}
                              >
                                루틴 {routines.length}개에서 사용
                              </button>
                            ) : (
                              '사용 중인 루틴 없음'
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    {onPick ? (
                      <button
                        type="button"
                        className="btn"
                        disabled={busy || Boolean(draft)}
                        onClick={() => {
                          playback.stop()
                          onPick(sound)
                        }}
                      >
                        선택
                      </button>
                    ) : (
                      <div className="sounds-item-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="소리 편집"
                          aria-label={`${sound.name} 편집`}
                          disabled={busy || Boolean(draft)}
                          onClick={() => {
                            setRemove('')
                            setTrimId('')
                            setRename({ id: sound.id, name: sound.name })
                          }}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="원본 다운로드"
                          aria-label={`${sound.name} 원본 다운로드`}
                          onClick={() => downloadAudio(sound)}
                        >
                          <Download size={17} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="삭제"
                          aria-label={`${sound.name} 삭제`}
                          onClick={() => {
                            setRename(null)
                            setTrimId('')
                            setRemove(sound.id)
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {trimId === sound.id && (
                  <TrimSound
                    sound={sound}
                    onClose={() => setTrimId('')}
                    onSave={(clip) => {
                      update((previous) => ({ ...previous, sounds: [clip, ...previous.sounds] }))
                      setTrimId('')
                      notify('선택한 구간을 클립으로 저장했어요.')
                    }}
                  />
                )}
                {usedBy === sound.id && !onPick && routines.length > 0 && (
                  <div className="sounds-detail">
                    <strong>이 소리를 쓰는 루틴</strong>
                    <p>{routines.map((routine) => routine.name).join(', ')}</p>
                  </div>
                )}
                {remove === sound.id && (
                  <div className="sounds-detail sounds-confirm">
                    <strong>‘{sound.name}’을 삭제할까요?</strong>
                    {routines.length > 0 && (
                      <p>루틴 {routines.length}개에서 이 소리가 빠져요. 구간 시간은 그대로예요.</p>
                    )}
                    {routines.length > 0 && <p>{routines.map((routine) => routine.name).join(', ')}</p>}
                    <div className="sounds-actions">
                      <button type="button" className="btn sounds-danger" onClick={() => removeSound(sound)}>
                        삭제
                      </button>
                      <button type="button" className="btn" onClick={() => setRemove('')}>
                        취소
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
