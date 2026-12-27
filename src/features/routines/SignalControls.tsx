import type { Routine } from '../../core/types'
import { breathChimesEnabled } from '../../core/timer/breathing'

type Settings = Pick<Routine, 'chimes' | 'endBell' | 'signal' | 'breathChimes'>
export function SignalControls({
  value,
  onChange,
}: {
  value: Routine
  onChange: (change: Partial<Settings>) => void
}) {
  const patterns = value.blocks.flatMap((b) => b.steps.flatMap((s) => (s.breath ? [s.breath] : [])))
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
      {patterns.length > 0 && (
        <div className="breath-tones">
          <label>
            <input
              type="checkbox"
              disabled={!value.chimes}
              checked={breathChimesEnabled(value)}
              onChange={(e) => onChange({ breathChimes: e.target.checked })}
            />
            호흡 박자음
          </label>
          <p className="help">
            {value.chimes
              ? '들숨은 두 음이 올라가고, 날숨은 내려가요.' +
                (patterns.some((p) => p[1] || p[3]) ? ' 멈출 때는 한 음만 울려요.' : '')
              : '시작·전환음을 켜면 호흡 박자음을 사용할 수 있어요.'}
          </p>
        </div>
      )}
    </div>
  )
}
