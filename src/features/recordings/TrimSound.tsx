import { useEffect, useRef, useState } from 'react'
import { Play, Square } from 'lucide-react'
import type { Sound } from '../../core/types'
import { decodeForTrim, trimWave } from '../../core/audio/audioTrim'
import { newId } from '../../core/storage/soundFiles'
import { errorText } from '../../shared/fileUtils'
import { usePlayback } from '../../shared/usePlayback'

export function TrimSound({
  sound,
  onSave,
  onClose,
}: {
  sound: Sound
  onSave: (clip: Sound) => void
  onClose: () => void
}) {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null)
  const [start, setStart] = useState('0')
  const [end, setEnd] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = useRef(false)
  const playback = usePlayback(setError)
  const maximum = buffer ? Math.ceil(buffer.duration * 1000) / 1000 : 0
  const from = start === '' ? NaN : Number(start)
  const to = end === '' ? NaN : Number(end)
  const valid = Boolean(buffer && from >= 0 && from < buffer.duration && to > from && to <= maximum)

  useEffect(() => {
    current.current = true
    void decodeForTrim(sound.blob)
      .then((decoded) => {
        if (!current.current) return
        setBuffer(decoded)
        setEnd(String(Math.ceil(decoded.duration * 1000) / 1000))
      })
      .catch(() => {
        if (current.current)
          setError('소리를 편집할 수 없어요. 이 기기에서 재생할 수 있는 파일을 선택해 주세요.')
      })
    return () => {
      current.current = false
    }
  }, [sound.blob])

  async function makeClip(save: boolean) {
    if (!save && playback.playing) {
      playback.stop()
      return
    }
    if (!buffer || !valid || busy) return
    setError('')
    setBusy(true)
    try {
      const clip = await trimWave(buffer, from, to)
      if (!current.current) return
      const result = { ...clip, name: `${sound.name} (클립)`, id: newId() }
      if (save) onSave(result)
      else playback.toggle(result)
    } catch (reason) {
      if (current.current) setError(errorText(reason, '선택한 구간을 자르지 못했어요.'))
    } finally {
      if (current.current) setBusy(false)
    }
  }

  function editRange(setValue: (value: string) => void, value: string) {
    playback.stop()
    setError('')
    setValue(value)
  }

  return (
    <form
      className="sounds-trim"
      onSubmit={(event) => {
        event.preventDefault()
        void makeClip(true)
      }}
    >
      <strong>구간 자르기</strong>
      <p>선택한 구간을 새 소리로 저장해요.</p>
      {buffer ? (
        <div className="sounds-trim-range">
          <label className="sounds-field">
            시작 (초)
            <input
              type="number"
              min="0"
              max={maximum}
              step="any"
              required
              value={start}
              disabled={busy}
              onChange={(event) => editRange(setStart, event.target.value)}
            />
          </label>
          <label className="sounds-field">
            끝 (초)
            <input
              type="number"
              min="0"
              max={maximum}
              step="any"
              required
              value={end}
              disabled={busy}
              onChange={(event) => editRange(setEnd, event.target.value)}
            />
          </label>
        </div>
      ) : (
        !error && <p role="status">소리 길이를 확인하고 있어요.</p>
      )}
      {buffer && !valid && <p>끝 시간을 시작 시간보다 늦게, {maximum}초 이내로 입력해 주세요.</p>}
      {error && (
        <p className="sounds-message sounds-error" role="alert">
          {error}
        </p>
      )}
      <div className="sounds-actions">
        <button type="button" className="btn" disabled={!valid || busy} onClick={() => void makeClip(false)}>
          {playback.playing ? (
            <>
              <Square size={15} /> 미리 듣기 정지
            </>
          ) : (
            <>
              <Play size={16} /> 구간 미리 듣기
            </>
          )}
        </button>
        <button type="submit" className="btn primary" disabled={!valid || busy}>
          클립 저장
        </button>
        <button type="button" className="btn" onClick={onClose}>
          닫기
        </button>
      </div>
    </form>
  )
}
