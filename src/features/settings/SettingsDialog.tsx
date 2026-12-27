import { Download, Moon, Sun } from 'lucide-react'
import { Backup } from './Backup'
import { SpeechSettings } from './SpeechSettings'
import type { usePwa } from '../../pwa/usePwa'
import { Modal, type DataProps } from '../../shared/ui'
import { ScreenControls } from '../../shared/ScreenControls'
import type { ScreenSettings } from '../../app/useScreenSettings'

type Props = {
  data: DataProps
  pwa: ReturnType<typeof usePwa>
  theme: string
  screen: ScreenSettings
  setTheme: (theme: string) => void
  close: () => void
  msg: string
}
export default function SettingsDialog({ data, pwa, theme, setTheme, screen, close, msg }: Props) {
  return (
    <Modal title="설정" onClose={close} toast={msg}>
      <div className="pad stack">
        <div className="row">
          <strong>화면 모드</strong>
          <button className="btn" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            {theme === 'light' ? '다크 모드로' : '라이트 모드로'}
          </button>
        </div>
        <div className="box">
          <h3>루틴 재생 화면</h3>
          <ScreenControls screen={screen} />
        </div>
        <div className="box stack">
          <h3>앱 설치 및 오프라인</h3>
          <p>
            {pwa.offlineReady
              ? '앱과 기본 소리가 이 기기에 준비됐어요. 인터넷 없이도 루틴을 사용할 수 있어요.'
              : '오프라인 준비가 완료되려면 인터넷 연결과 HTTPS 또는 localhost 환경이 필요합니다.'}
          </p>
          {pwa.installed ? (
            <p>앱으로 실행 중입니다.</p>
          ) : pwa.canInstall ? (
            <button className="btn primary" onClick={pwa.install}>
              <Download size={17} />
              Flowcue 설치
            </button>
          ) : (
            <p>
              iPhone에서는 Safari의 공유 메뉴에서 ‘홈 화면에 추가’를, Chrome에서는 브라우저 메뉴에서 ‘앱
              설치’를 선택하세요.
            </p>
          )}
          {pwa.updateReady && (
            <button className="btn" onClick={pwa.update}>
              새 버전 적용
            </button>
          )}
        </div>
        <div className="box">
          <SpeechSettings />
        </div>
        <h3>데이터 관리</h3>
        <Backup {...data} />
        <a className="text-btn" href="./credits.txt" target="_blank" rel="noreferrer">
          사진 출처와 오픈소스 라이선스
        </a>
        <p className="help">
          화면이 잠기면 기기에 따라 타이머 소리와 음성 재생이 중단될 수 있습니다. 수면 루틴은 기상 알람을
          지원하지 않습니다.
        </p>
      </div>
    </Modal>
  )
}
