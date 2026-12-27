import { LockKeyhole, Moon } from 'lucide-react'
import { delays, type ScreenSettings } from '../app/useScreenSettings'
import './screenControls.css'

export function ScreenControls({ screen, warning }: { screen: ScreenSettings; warning?: string }) {
  const supported = !!navigator.wakeLock
  return (
    <div className="screen-controls">
      <button
        role="switch"
        aria-checked={supported && screen.wake}
        disabled={!supported}
        onClick={() => screen.change({ wake: !screen.wake })}
      >
        <LockKeyhole size={18} />
        화면 켜짐 유지
        <i />
      </button>
      {!supported ? (
        <p>이 브라우저는 화면 켜짐 유지를 지원하지 않아요.</p>
      ) : warning ? (
        <p role="status">{warning}</p>
      ) : (
        <p>재생 중 자동 잠금을 막고, 일시 정지하거나 종료하면 해제해요.</p>
      )}
      <button
        role="switch"
        aria-checked={screen.black}
        onClick={() => screen.change({ black: !screen.black })}
      >
        <Moon size={18} />
        검은 화면 모드
        <i />
      </button>
      {screen.black && (
        <label>
          자동 전환 시간
          <select value={screen.delay} onChange={(e) => screen.change({ delay: +e.target.value })}>
            {delays.map((seconds) => (
              <option key={seconds} value={seconds}>
                {seconds === 60 ? '1분' : seconds + '초'} 후
              </option>
            ))}
          </select>
        </label>
      )}
      <p>조작이 없으면 화면만 검게 바뀌어요. 한 번 탭하면 재생 화면으로 돌아와요.</p>
    </div>
  )
}
