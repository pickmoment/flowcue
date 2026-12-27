import { lazy, useRef, useState } from 'react'
import {
  AudioLines,
  BookHeart,
  ChartNoAxesColumn,
  CloudOff,
  Heart,
  House,
  Plus,
  Settings,
} from 'lucide-react'
import { Home } from '../features/home/Home'
import { Player } from '../features/player/Player'
import { blank } from '../core/catalog'
import { validate } from '../core/timer/timeline'
import { usePwa } from '../pwa/usePwa'
import { Modal, DataContext } from '../shared/ui'
import type { Routine, Session } from '../core/types'

import { Deferred } from '../shared/Deferred'
import { SessionResult } from '../features/player/SessionResult'
import { useLibrary } from './useLibrary'
import { useRoute } from './useRoute'
import { useTheme } from './useTheme'
import { useScreenSettings } from './useScreenSettings'

const SettingsDialog = lazy(() => import('../features/settings/SettingsDialog'))
const RoutineDetail = lazy(() => import('../features/routines/RoutineDetail'))
const Editor = lazy(() => import('../features/editor/Editor'))
const History = lazy(() => import('../features/history/History'))
const SoundsPage = lazy(() => import('../features/sounds/SoundsPage'))
const nav = [
  ['', '홈', House],
  ['mine', '내 루틴', BookHeart],
  ['sounds', '소리함', AudioLines],
  ['history', '기록', ChartNoAxesColumn],
] as const
type Layer =
  | { kind: 'detail' | 'edit' | 'play'; r: Routine }
  | { kind: 'done'; s: Session }
  | { kind: 'settings' | 'night' }
export function App() {
  const { path, page } = useRoute()
  const [layer, setLayer] = useState<Layer | null>(null)
  const [toast, setToast] = useState('')
  const clear = useRef(0)
  const pwa = usePwa()

  const { theme, setTheme } = useTheme()
  const screen = useScreenSettings()
  const { lib, update, error, saving } = useLibrary(!!layer)
  if (!lib)
    return (
      <div className="empty">
        <h2>{error || 'Flowcue'}</h2>
        {error && (
          <button className="btn" onClick={() => location.reload()}>
            새로고침
          </button>
        )}
      </div>
    )
  function notify(msg: string) {
    clearTimeout(clear.current)
    setToast(msg)
    clear.current = window.setTimeout(() => setToast(''), 3200)
  }
  const data = { lib, update, notify }
  const close = () => setLayer(null)
  const start = (r: Routine) => {
    const reason = validate(r, lib.sounds)
    if (reason) return notify(reason)
    update((l) => ({ ...l, recent: r.id }))
    setToast('')
    setLayer({ kind: 'play', r })
  }
  const detail = (r: Routine) => setLayer({ kind: 'detail', r })
  const edit = (r: Routine) => setLayer({ kind: 'edit', r })
  const create = () => edit(blank())
  const favorite = (r: Routine) =>
    update((l) => ({
      ...l,
      favorites: l.favorites.includes(r.id)
        ? l.favorites.filter((id) => id !== r.id)
        : [r.id, ...l.favorites],
    }))
  const finish = (s: Session) => {
    update((l) => ({ ...l, history: [s, ...l.history] }))
    setLayer(s.routine.category === '수면' && s.complete ? { kind: 'night' } : { kind: 'done', s })
  }
  const save = (r: Routine) => {
    update((l) => ({ ...l, routines: [r, ...l.routines.filter((t) => t.id !== r.id)] }))
    detail(r)
    notify('내 루틴에 저장했어요.')
  }
  const remove = (r: Routine) => {
    if (!confirm('‘' + r.name + '’ 루틴을 삭제할까요? 소리함과 기록은 유지됩니다.')) return
    update((l) => ({
      ...l,
      recent: l.recent === r.id ? '' : l.recent,
      routines: l.routines.filter((t) => t.id !== r.id),
      favorites: l.favorites.filter((id) => id !== r.id),
    }))
    close()
    notify('루틴을 삭제했어요.')
  }
  const favoriteButton = (r: Routine) => (
    <button
      className="icon-btn"
      aria-pressed={lib.favorites.includes(r.id)}
      aria-label="즐겨찾기"
      onClick={() => favorite(r)}
    >
      <Heart size={20} fill={lib.favorites.includes(r.id) ? 'currentColor' : 'none'} />
    </button>
  )
  const custom = (r: Routine) => lib.routines.some((t) => t.id === r.id)
  const msg = error || (toast && saving ? '기기에 저장 중…' : toast)
  return (
    <DataContext.Provider value={data}>
      <header className="top">
        <div className="shell bar">
          <a className="brand" href="#/" aria-label="Flowcue 홈">
            <svg
              width="37"
              height="37"
              viewBox="0 0 36 36"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M2 19h32M6 25h24M12 31h12M7 18a11 11 0 0 1 22 0" />
            </svg>
            Flowcue
          </a>
          <nav className="main-nav" aria-label="주 메뉴">
            {nav.map(([id, label, Icon]) => (
              <a key={id} href={'#/' + id} aria-current={page === id ? 'page' : undefined}>
                <Icon size={18} />
                {label}
              </a>
            ))}
          </nav>
          <div className="top-actions">
            <button className="icon-btn" onClick={() => setLayer({ kind: 'settings' })} aria-label="설정">
              <Settings size={21} />
            </button>
            <button className="btn primary make" onClick={create}>
              <Plus size={18} />
              루틴 만들기
            </button>
          </div>
        </div>
      </header>
      <main aria-busy={saving} className={'shell ' + (page ? 'inner' : '')}>
        {page === 'sounds' ? (
          <>
            <h1>소리함</h1>
            <p className="sub">내 목소리로 안내를 녹음하거나 루틴에 어울리는 배경음을 골라 보세요.</p>
            <Deferred key={page}>
              <SoundsPage
                {...data}
                create={edit}
                blocked={!!layer}
                showAmbience={path === 'sounds/ambient'}
              />
            </Deferred>
          </>
        ) : page === 'history' ? (
          <>
            <h1>기록</h1>
            <p className="sub">이 기기에서 함께한 시간을 돌아보세요.</p>
            <Deferred key={page}>
              <History {...data} />
            </Deferred>
          </>
        ) : (
          <Home key={page} {...{ lib, start, detail, create, favorite }} mine={page === 'mine'} />
        )}
        <footer className="footer">
          <span>Flowcue</span>
          <button onClick={() => setLayer({ kind: 'settings' })}>
            <CloudOff size={15} />
            {pwa.offlineReady ? '오프라인 사용 가능' : '설치 및 데이터 관리'}
          </button>
        </footer>
      </main>
      {msg && !layer && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}

      {layer && (
        <Deferred key={layer.kind} close={close}>
          {layer.kind === 'settings' && (
            <SettingsDialog {...{ data, theme, setTheme, screen, pwa, close, msg }} />
          )}
          {layer.kind === 'detail' && (
            <RoutineDetail
              r={layer.r}
              custom={custom(layer.r)}
              {...{ data, detail, close, remove, edit, start, msg, favoriteButton }}
            />
          )}
          {layer.kind === 'edit' && (
            <Editor
              {...data}
              source={layer.r}
              custom={custom(layer.r)}
              onSave={save}
              onClose={close}
              toast={msg}
            />
          )}
          {layer.kind === 'play' && (
            <Modal title="루틴 재생" kind="fullscreen">
              <Player
                routine={layer.r}
                sounds={lib.sounds}
                screen={screen}
                onFinish={finish}
                onClose={close}
              />
            </Modal>
          )}
          {layer.kind === 'night' && (
            <Modal title="수면 종료" kind="fullscreen night">
              <button className="night" onClick={close} aria-label="홈으로 돌아가기">
                탭하여 돌아가기
              </button>
            </Modal>
          )}

          {layer.kind === 'done' && (
            <SessionResult s={layer.s} {...{ data, close, edit, start, msg, favoriteButton }} />
          )}
        </Deferred>
      )}
    </DataContext.Provider>
  )
}
