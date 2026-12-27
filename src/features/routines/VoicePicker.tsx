import { useState } from 'react'
import { Mic, Play, Speech, Square } from 'lucide-react'
import { guide, guideIds, guidedCue, speechClip } from '../../core/speech/guides'
import { categories, type Category, type Cue, type Sound } from '../../core/types'
import { Modal, type DataProps } from '../../shared/ui'
import { RecordingPicker } from '../recordings/RecordingPicker'
import { usePlayback } from '../../shared/usePlayback'
import { useVoices } from '../../shared/useVoices'
import { noVoice } from '../../core/speech/speech'
import './guides.css'

interface Props extends DataProps {
  category: Category
  onClose: () => void
  select: (cue: Cue, sound?: Sound) => void
  defaultTab?: 'guide' | 'record'
}
export function VoicePicker({ category, onClose, select, defaultTab = 'guide', ...data }: Props) {
  const [tab, setTab] = useState(defaultTab)
  const available = useVoices().length > 0
  const [text, write] = useState('')
  const [busy, setBusy] = useState(false)
  const [group, setGroup] = useState<string>(category)
  const [error, report] = useState('')
  const samples = usePlayback(report)
  return (
    <Modal
      title="안내 음성 선택"
      onClose={() => {
        if (!busy || confirm('저장하지 않은 녹음이나 파일을 버리고 닫을까요?')) onClose()
      }}
      kind="voice-picker"
    >
      <div className="pad stack">
        <div className="wrap">
          <button
            className="pill"
            disabled={busy}
            aria-pressed={tab === 'guide'}
            onClick={() => setTab('guide')}
          >
            <Speech size={17} />
            기본 멘트
          </button>
          <button
            className="pill"
            aria-pressed={tab === 'record'}
            onClick={() => {
              samples.stop()
              setTab('record')
            }}
          >
            <Mic size={17} />내 목소리
          </button>
        </div>
        {tab === 'guide' ? (
          <>
            {!available && <p className="help">{noVoice}</p>}
            <div className="tts-write">
              <input
                aria-label="직접 입력할 멘트"
                placeholder="내 안내 문구 입력"
                value={text}
                maxLength={180}
                onChange={(e) => {
                  samples.stop()
                  write(e.target.value)
                }}
              />
              <button
                className="icon-btn"
                aria-label="입력한 멘트 듣기"
                disabled={!available || !text.trim()}
                onClick={() => samples.toggle(speechClip(text.trim()), 85)}
              >
                {samples.playing === 'text:' + text.trim() ? <Square size={15} /> : <Play size={15} />}
              </button>
              <button
                className="text-btn"
                disabled={!text.trim()}
                onClick={() => select({ text: text.trim(), offset: 0, read: true })}
              >
                사용
              </button>
            </div>
            <div className="wrap guide-groups">
              {[...categories, '확언'].map((g) => (
                <button
                  key={g}
                  aria-pressed={group === g}
                  onClick={() => {
                    samples.stop()
                    setGroup(g)
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
            <div>
              {guideIds
                .filter((id) => guide(id).category === group)
                .map((id) => {
                  const clip = guide(id)
                  const live = samples.playing === clip.id
                  return (
                    <div className="guide-line" key={id}>
                      <button
                        className="icon-btn"
                        aria-label={clip.text + (live ? ' 정지' : ' 미리 듣기')}
                        disabled={!available}
                        onClick={() => samples.toggle(clip, 85)}
                      >
                        {live ? <Square size={15} /> : <Play size={15} fill="currentColor" />}
                      </button>
                      <span className="grow">{clip.text}</span>
                      <button
                        className="text-btn"
                        aria-label={clip.text + ' 선택'}
                        onClick={() => select(guidedCue(id))}
                      >
                        선택
                      </button>
                    </div>
                  )
                })}
            </div>
            <p className="help">설정에서 한국어 TTS 목소리와 읽기 속도를 조절할 수 있습니다.</p>
          </>
        ) : (
          <RecordingPicker
            {...data}
            onBusy={setBusy}
            onPick={(sound) => select({ soundId: sound.id, offset: 0, text: '' }, sound)}
          />
        )}
      </div>
    </Modal>
  )
}
