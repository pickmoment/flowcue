import { SignalControls } from './SignalControls'
import { useVoices } from '../../shared/useVoices'
import { noVoice } from '../../core/speech/speech'
import { useRef, useState } from 'react'
import { ChevronDown, Play, Square } from 'lucide-react'
import { AmbienceControls } from '../ambience/AmbienceControls'
import { VoicePicker } from './VoicePicker'
import { usePlayback } from '../../shared/usePlayback'
import { validate } from '../../core/timer/timeline'
import { clock, defaultAmbience, voiceCount } from '../../core/catalog'
import { cueTime } from '../../core/timer/timeline'
import { guideCount, guideFor, setVoice } from '../../core/speech/guides'
import type { Cue, Routine, Sound } from '../../core/types'
import type { DataProps } from '../../shared/ui'

type Props = DataProps & { routine: Routine; onChange: (next: Routine) => void }
type Target = { block: number; step: number; index: number }
export function DetailMix({ routine: r, onChange, ...data }: Props) {
  const [pick, choose] = useState<Target>()
  const available = useVoices().length > 0
  const last = useRef(r.ambience === '없음' ? defaultAmbience[r.category] : r.ambience)
  const [panel, open] = useState('')
  const [error, report] = useState('')
  const preview = usePlayback(report)
  const bg = r.ambience !== '없음'
  const guides = guideCount(r),
    recorded = voiceCount(r)
  const voiced = guides + recorded > 0 && r.voiceEnabled !== false
  const change = (props: Partial<Routine>) => onChange({ ...r, ...props })
  function select(clip: Cue, sound?: Sound) {
    if (!pick) return
    const blocks = structuredClone(r.blocks)
    const cues = blocks[pick.block].steps[pick.step].cues
    if (pick.index < 0) cues.push(clip)
    else setVoice(cues[pick.index], clip)
    const next = { ...r, blocks, voiceEnabled: true }
    const problem = validate(next, sound ? [...data.lib.sounds, sound] : data.lib.sounds)
    report(problem ? '음성을 바꾸지 못했어요. ' + problem : '')
    if (!problem) onChange(next)
    choose(undefined)
    open('안내 음성')
  }
  function row(title: string, description: string, on: boolean, toggle: () => void) {
    return (
      <div className="mix-row">
        <button className="mix-toggle" role="switch" aria-label={title} aria-checked={on} onClick={toggle}>
          <span />
        </button>
        <button
          className="mix-expand"
          aria-expanded={panel === title}
          onClick={() => {
            preview.stop()
            open(panel === title ? '' : title)
          }}
        >
          <strong>{title}</strong>
          <span>{description}</span>
          <ChevronDown size={17} />
        </button>
      </div>
    )
  }
  const entries = r.blocks.flatMap((b, block) =>
    b.steps.flatMap((s, step) =>
      s.cues.map((cue, index) => ({
        target: { block, step, index },
        cue,
        label: s.name + ' · ' + clock(cueTime(s.seconds, cue)),
      })),
    ),
  )
  const info = [
    guides ? (available ? '기기 TTS ' : '문구 ') + guides + '개' : '',
    recorded ? '내 목소리 ' + recorded + '개' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="mix">
      {row('배경음', bg ? r.ambience : '꺼짐', bg, () => {
        if (bg) last.current = r.ambience
        change({ ambience: bg ? '없음' : last.current })
      })}
      {panel === '배경음' && (
        <AmbienceControls
          mode="editor"
          value={r}
          onChange={(v) => {
            if (bg) last.current = r.ambience
            change(v)
          }}
          volume={r.levels.bg}
          onVolume={(bg) => change({ levels: { ...r.levels, bg } })}
          blocked={!!pick}
        />
      )}
      {row('안내 음성', voiced ? info : info ? '꺼짐' : '음성 추가', voiced, () => {
        preview.stop()
        if (!info) choose(entries[0]?.target ?? { block: 0, step: 0, index: -1 })
        else change({ voiceEnabled: !voiced })
      })}
      {panel === '안내 음성' && (
        <div className="mix-clips">
          {!!guides && !available && <p className="help">{noVoice}</p>}
          {!!guides && available && (
            <p className="help">기기 TTS · 목소리와 속도는 설정에서 바꿀 수 있어요.</p>
          )}
          <label className="amb-slider">
            음성 음량
            <input
              type="range"
              aria-label="음성 음량"
              value={r.levels.voice}
              onChange={(e) => {
                preview.volume(+e.target.value)
                change({ levels: { ...r.levels, voice: +e.target.value } })
              }}
            />
            <output>{r.levels.voice}%</output>
          </label>
          {!voiced && <p className="help">음성을 선택하면 안내가 켜집니다.</p>}
          {r.levels.voice === 0 && <p className="help">음량이 0이에요.</p>}
          {error && (
            <p className="danger" role="alert">
              {error}
            </p>
          )}
          {entries.map(({ cue, target, label }, i) => {
            const clip = guideFor(cue) ?? data.lib.sounds.find((t) => t.id === cue.soundId)
            const live = clip && preview.playing === clip.id
            return (
              <div className="guide-line" key={i}>
                {clip && (available || 'blob' in clip) && (
                  <button
                    className="icon-btn"
                    aria-label={label + (live ? ' 정지' : ' 미리 듣기')}
                    onClick={() => preview.toggle(clip, r.levels.voice)}
                  >
                    {live ? <Square size={15} /> : <Play size={15} fill="currentColor" />}
                  </button>
                )}
                <div className="grow">
                  <small>{label}</small>
                  {clip?.name || cue.text}
                </div>
                <button
                  className="text-btn"
                  aria-label={label + ' 음성 변경'}
                  onClick={() => {
                    preview.stop()
                    choose(target)
                  }}
                >
                  {clip ? (!available && 'text' in clip ? '녹음' : '변경') : '추가'}
                </button>
              </div>
            )
          })}
          {!entries.length && (
            <button className="text-btn" onClick={() => choose({ block: 0, step: 0, index: -1 })}>
              시작 음성 추가
            </button>
          )}
        </div>
      )}
      {r.category !== '수면' && <SignalControls value={r} onChange={change} />}
      <p className="help">이번 재생에만 적용돼요. 계속 쓰려면 편집 화면에서 저장하세요.</p>
      {pick && (
        <VoicePicker
          {...data}
          defaultTab={available ? 'guide' : 'record'}
          category={r.category}
          onClose={() => choose(undefined)}
          select={select}
        />
      )}
    </div>
  )
}
