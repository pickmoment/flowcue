import type { Routine } from '../../core/types'

type Settings = Pick<Routine, 'chimes' | 'endBell' | 'signal'>
export function SignalControls({
  value,
  onChange,
}: {
  value: Settings
  onChange: (change: Partial<Settings>) => void
}) {
  return (
    <div className="wrap mix-tones">
      <label>
        <input
          type="checkbox"
          checked={value.chimes}
          onChange={(e) => onChange({ chimes: e.target.checked })}
        />
        시작·전환음
      </label>
      <label>
        <input
          type="checkbox"
          checked={value.endBell}
          onChange={(e) => onChange({ endBell: e.target.checked })}
        />
        종료음
      </label>
      <select
        aria-label="신호음 종류"
        disabled={!value.chimes && !value.endBell}
        value={value.signal ?? '종소리'}
        onChange={(e) => onChange({ signal: e.target.value as Settings['signal'] })}
      >
        <option>종소리</option>
        <option>목탁</option>
        <option>팅샤</option>
        <option>공</option>
      </select>
    </div>
  )
}
