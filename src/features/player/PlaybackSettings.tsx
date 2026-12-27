import { Bell, LockKeyhole, Mic } from 'lucide-react'
import { AmbienceControls } from '../ambience/AmbienceControls'
import type { Routine } from '../../core/types'
import type { usePlayer } from './usePlayer'

export default function PlaybackSettings({
  p,
  routine,
}: {
  p: ReturnType<typeof usePlayer>
  routine: Routine
}) {
  const sleep = routine.category === '수면'
  return (
    <>
      <AmbienceControls
        mode="live"
        value={p.landscape}
        onChange={p.setLandscape}
        volume={p.levels.bg}
        onVolume={(bg) => p.setLevels({ ...p.levels, bg })}
      />
      {(
        [
          ['voice', '목소리', Mic],
          ['bell', '신호음', Bell],
        ] as const
      ).map(([key, name, Icon]) => {
        const disabled =
          key === 'voice' ? routine.voiceEnabled === false : sleep || !(routine.chimes || routine.endBell)
        return (
          <label className="ap-level" key={key}>
            <Icon size={19} />
            <span>{name}</span>
            <input
              type="range"
              aria-label={name + ' 음량'}
              min="0"
              max="100"
              disabled={disabled}
              value={p.levels[key]}
              onChange={(e) => p.setLevels({ ...p.levels, [key]: +e.target.value })}
            />
            <span>{disabled ? '끔' : p.levels[key]}</span>
          </label>
        )
      })}
      <button className="ap-wake" onClick={p.toggleWake} role="switch" aria-checked={p.wake}>
        <LockKeyhole size={19} />
        화면 켜짐 유지
        <i />
      </button>
      <p>화면을 잠그거나 앱을 벗어나면 소리가 멈출 수 있어요.</p>
      {p.muted && <p>전체 음소거가 켜져 있어요.</p>}
      {p.error && <p role="status">{p.error}</p>}
    </>
  )
}
