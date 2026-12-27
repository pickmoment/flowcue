import { useState, useEffect } from 'react'
import { noVoice, speechOptions, saveSpeech, readAloud } from '../../core/speech/speech'
import { useVoices } from '../../shared/useVoices'
import './speech.css'
import '../../shared/slider.css'

export function SpeechSettings() {
  const voices = useVoices()
  const [prefs, set] = useState(speechOptions)
  const [stop, setStop] = useState<() => void>()
  const [message, report] = useState('')
  useEffect(() => () => stop?.(), [stop])
  function change(next: typeof speechOptions) {
    setStop(undefined)
    set(next)
    saveSpeech(next)
  }
  if (!voices.length) return <p className="help">{noVoice}</p>
  return (
    <div className="speech-settings">
      <label>
        기기 음성 (TTS)
        <select
          aria-label="한국어 목소리"
          value={voices.some((v) => v.voiceURI === prefs.voice) ? prefs.voice : ''}
          onChange={(e) => change({ ...prefs, voice: e.target.value })}
        >
          <option value="">자동 선택</option>
          {voices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      {(['rate', 'pitch'] as const).map((k, i) => (
        <label className="amb-slider" key={k}>
          {i ? '목소리 높이' : '읽기 속도'}
          <input
            aria-label={i ? '목소리 높이' : '읽기 속도'}
            type="range"
            min=".6"
            max="1.4"
            step=".05"
            value={prefs[k]}
            onChange={(e) => change({ ...prefs, [k]: +e.target.value })}
          />
          <output>{Math.round(prefs[k] * 100)}%</output>
        </label>
      ))}
      <button
        className="text-btn"
        onClick={() => {
          report('')
          if (stop) return setStop(undefined)
          const cancel = readAloud('숨이 닿는 곳에 가만히 주의를 기울여 보세요.', 85, (msg) => {
            report(msg ?? '')
            setStop(undefined)
          })
          setStop(() => cancel)
        }}
      >
        {stop ? '목소리 정지' : '목소리 미리 듣기'}
      </button>
      {message && <p role="alert">{message}</p>}
      <p className="help">이 기기의 모든 루틴에 적용됩니다. 설치된 한국어 음성만 사용합니다.</p>
    </div>
  )
}
