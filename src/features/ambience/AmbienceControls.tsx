import { lazy, useState, useContext } from 'react'
import {
  AudioLines,
  BellRing,
  ChevronDown,
  CircleDot,
  CloudRain,
  Droplets,
  Drum,
  Piano,
  Disc3,
  AudioWaveform,
  AlignVerticalDistributeCenter,
  Gem,
  CircleDashed,
  Disc,
  Flame,
  Music2,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trees,
  Waves,
  Wind,
  VolumeX,
  Upload,
} from 'lucide-react'
import {
  type Landscape,
  type Ambience,
  groups,
  soundscapes,
  values,
  suggested,
  melodic,
  isSoundscape,
} from '../../core/audio/ambience'
import { DataContext, Modal } from '../../shared/ui'
import { RecordingPicker } from '../recordings/RecordingPicker'
import type { Control } from '../../core/audio/ambience'
import { blank } from '../../core/catalog'
import type { Routine } from '../../core/types'
import '../../shared/slider.css'
import './ambience.css'

import { Deferred } from '../../shared/Deferred'
import { usePreview } from './usePreview'
import './music.css'

const MelodyEditor = lazy(() => import('../composer/MelodyEditor'))
const icons = {
  CloudRain,
  Waves,
  Droplets,
  Trees,
  Flame,
  Wind,
  CircleDot,
  Drum,
  Piano,
  Disc3,
  AudioWaveform,
  AlignVerticalDistributeCenter,
  Gem,
  CircleDashed,
  Disc,
  BellRing,
  Music2,
  AudioLines,
}
interface Props {
  value: Landscape
  onChange: (v: Landscape) => void
  volume: number
  onVolume: (level: number) => void
  mode: 'editor' | 'live' | 'library'
  blocked?: boolean
}

export function AmbienceControls({ value, onChange, volume, onVolume, mode, blocked = false }: Props) {
  const { ambience: kind, tuning, trackId, composition } = value
  const data = useContext(DataContext)!
  const [panel, setPanel] = useState<'music' | 'compose'>()
  const [busy, setBusy] = useState(false)
  const songs = data.lib.melodies ?? []
  const choices = composition && !songs.some((s) => s.id === composition.id) ? [composition, ...songs] : songs
  const custom = melodic(kind) ? composition : undefined
  const live = mode === 'live'
  const gallery = mode === 'library'
  const { playing, toggle, error } = usePreview(value, volume, blocked || live || !!panel)
  const Icon = isSoundscape(kind) ? icons[soundscapes[kind].icon] : kind === '내 음악' ? Music2 : VolumeX
  const select = (ambience: Ambience) => {
    if (ambience === kind) return
    const next = { ...tuning }
    // Preserve an older unconfigured instrument when returning to it later.
    if (isSoundscape(kind) && !next[kind] && suggested(kind)[3]) next[kind] = values(kind)
    if (isSoundscape(ambience) && !next[ambience]) {
      const preset = suggested(ambience)
      if (preset[3]) next[ambience] = preset
    }
    onChange({
      ambience,
      tuning: next,
      composition,
      trackId: ambience === '내 음악' || ambience === '없음' ? trackId : undefined,
    })
  }
  const settings = isSoundscape(kind) ? values(kind, tuning) : []
  const defaults = isSoundscape(kind) ? suggested(kind) : []
  function chooseTrack(id: string) {
    onChange({ ambience: '내 음악', trackId: id, composition, tuning })
    setPanel(undefined)
  }
  function adjust(index: number, value: number) {
    if (!isSoundscape(kind)) return
    const next = settings.slice()
    next[index] = value
    onChange({
      ambience: kind,
      tuning: { ...tuning, [kind]: next },
      composition: index === 3 && melodic(kind) ? undefined : composition,
      trackId,
    })
  }
  const preview = !live && (
    <button
      type="button"
      className="amb-play"
      aria-label={playing ? '배경음 정지' : '배경음 미리 듣기'}
      disabled={kind === '없음' || blocked}
      onClick={toggle}
    >
      {playing ? <Square size={14} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      {playing ? '정지' : '미리 듣기'}
    </button>
  )
  return (
    <div className={'amb amb-' + mode}>
      {gallery && (
        <div className="amb-catalog">
          {Object.entries(groups).map(([title, choices]) => (
            <div key={title} role="group" aria-label={title}>
              <h3>{title}</h3>
              <div className="amb-tiles">
                {choices.map((name) => {
                  const Symbol = icons[soundscapes[name].icon]
                  return (
                    <button
                      type="button"
                      aria-pressed={name === kind}
                      key={name}
                      onClick={() => select(name)}
                    >
                      <Symbol size={19} />
                      {name}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="amb-panel">
        {gallery && kind !== '없음' ? (
          <div
            className="amb-feature"
            style={{
              backgroundImage:
                'linear-gradient(90deg,#051d20bf,#081f2040),url(./scenes/' +
                (isSoundscape(kind) ? soundscapes[kind].cover : 'dawn') +
                '.webp)',
            }}
          >
            <strong>
              <Icon />
              {kind}
            </strong>
            {preview}
          </div>
        ) : (
          <div className="amb-heading">
            <label className="amb-choice">
              <Icon size={18} />
              <span>배경음</span>
              <select
                aria-label="배경음 종류"
                value={kind === '내 음악' ? 'track:' + trackId : kind}
                onChange={(e) =>
                  e.target.value.startsWith('track:')
                    ? chooseTrack(e.target.value.slice(6))
                    : select(e.target.value as Ambience)
                }
              >
                <option>없음</option>
                {Object.entries(groups).map(([title, names]) => (
                  <optgroup label={title} key={title}>
                    {names.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </optgroup>
                ))}
                {!!data.lib.sounds.length && (
                  <optgroup label="내 음악">
                    {data.lib.sounds.map((s) => (
                      <option key={s.id} value={'track:' + s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <ChevronDown size={15} />
            </label>
            {kind !== '없음' && preview}
          </div>
        )}
        {kind !== '없음' && (
          <div className="amb-settings">
            <label className="amb-slider">
              <span>배경음 음량</span>
              <input
                aria-label="배경음 음량"
                type="range"
                value={volume}
                min={0}
                max={100}
                onChange={(e) => onVolume(+e.target.value)}
              />
              <output>{volume}%</output>
            </label>
            {kind === '내 음악' && (
              <p className="help music-name">
                {data.lib.sounds.find((s) => s.id === trackId)?.name} · 원본 반복 재생
              </p>
            )}
            {isSoundscape(kind) &&
              soundscapes[kind].controls.map((spec: Control, index) => {
                const { label, min, max, unit } = spec
                const v = settings[index]
                if (spec.choices) {
                  return (
                    <label className="amb-slider amb-pattern" key={label}>
                      <span>{label}</span>
                      <select
                        aria-label={label}
                        value={custom ? 'song:' + custom.id : v}
                        onChange={(e) => {
                          const selection = e.target.value
                          if (selection.startsWith('song:'))
                            onChange({
                              ambience: kind,
                              tuning,
                              composition: choices.find((s) => s.id === selection.slice(5)),
                            })
                          else adjust(index, +selection)
                        }}
                      >
                        {spec.choices.map((name, i) => (
                          <option value={i} key={name}>
                            {name}
                          </option>
                        ))}
                        {melodic(kind) && !!choices.length && (
                          <optgroup label="내 멜로디">
                            {choices.map((s) => (
                              <option value={'song:' + s.id} key={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </label>
                  )
                }
                if (index === 4 && !settings[3] && !custom) return null
                const display = (v > 0 && min < 0 ? '+' : '') + v + unit
                return (
                  <label className="amb-slider" key={label}>
                    <span>{label}</span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={v}
                      aria-label={label}
                      aria-valuetext={display}
                      onChange={(e) => adjust(index, +e.target.value)}
                    />
                    <output>{display}</output>
                  </label>
                )
              })}
            <div className="amb-foot">
              <span>
                {volume === 0
                  ? '음량이 0이에요.'
                  : live
                    ? '이번 재생에 적용됩니다.'
                    : playing
                      ? '미리 듣는 중'
                      : ''}
              </span>
              {isSoundscape(kind) && (
                <button
                  type="button"
                  aria-label={kind + ' 속성 초기화'}
                  disabled={!custom && settings.every((v, i) => v === defaults[i])}
                  onClick={() => {
                    const next = { ...tuning }
                    if (defaults[3]) next[kind] = defaults
                    else delete next[kind]
                    onChange({ ambience: kind, tuning: next, composition: custom ? undefined : composition })
                  }}
                >
                  <RotateCcw size={13} />
                  속성 초기화
                </button>
              )}
            </div>
          </div>
        )}
        {!live && (
          <div className="music-actions">
            <button onClick={() => setPanel('compose')}>
              <Music2 size={16} />
              {custom ? '내 멜로디 편집' : '멜로디 만들기'}
            </button>
            <button onClick={() => setPanel('music')}>
              <Upload size={16} />내 음악
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {panel === 'music' && (
        <Modal
          title="내 음악"
          onClose={() => {
            if (!busy || confirm('저장하지 않은 파일이나 녹음을 버릴까요?')) setPanel(undefined)
          }}
        >
          <div className="pad stack">
            <p className="help">
              직접 만든 음악을 가져오거나 소리함에서 선택하세요. 원래 음높이와 속도로 루틴이 끝날 때까지
              반복합니다.
            </p>
            <RecordingPicker {...data} onBusy={setBusy} onPick={(s) => chooseTrack(s.id)} />
          </div>
        </Modal>
      )}
      {panel === 'compose' && (
        <Deferred close={() => setPanel(undefined)}>
          <MelodyEditor
            value={value}
            onUse={(next) => {
              onChange(next)
              setPanel(undefined)
            }}
            onClose={() => setPanel(undefined)}
          />
        </Deferred>
      )}
    </div>
  )
}

export function AmbienceLibrary({ create, blocked }: { create: (r: Routine) => void; blocked: boolean }) {
  const [value, set] = useState<Landscape>({ ambience: '빗소리' })
  const [level, volume] = useState(32)
  return (
    <div className="amb-studio">
      <AmbienceControls
        mode="library"
        value={value}
        onChange={set}
        volume={level}
        onVolume={volume}
        blocked={blocked}
      />
      <button
        className="btn primary"
        onClick={() => {
          const routine = blank()
          create({ ...routine, ...value, levels: { ...routine.levels, bg: level } })
        }}
      >
        <Plus size={17} />이 소리로 루틴 만들기
      </button>
    </div>
  )
}
