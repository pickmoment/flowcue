import { useState } from 'react'
import {
  BookOpen,
  Dumbbell,
  Flower2,
  Moon,
  Timer,
  Wind,
  ArrowDownWideNarrow,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Heart,
  History,
  LayoutGrid,
  Mic,
  Play,
  Plus,
  Sunrise,
  TimerReset,
} from 'lucide-react'
import { catalog, getFeatured, scenes, captions, time, voiceCount } from '../../core/catalog'
import { duration } from '../../core/timer/timeline'
import type { Library, Routine } from '../../core/types'
import { categories } from '../../core/types'
import './home.css'

const icons = { 명상: Flower2, 호흡: Wind, 운동: Dumbbell, 수면: Moon, 공부: Timer, 독서: BookOpen }
export interface Actions {
  start: (r: Routine) => void
  detail: (r: Routine) => void
  favorite: (r: Routine) => void
  create: () => void
}
type Props = Actions & { lib: Library; mine: boolean }
export function Home({ start, detail, favorite, create, lib, mine }: Props) {
  const [cat, filter] = useState('전체')
  const [sort, setSort] = useState('추천순')
  const [slide, setSlide] = useState(0)
  const all = lib.routines.concat(catalog)
  const recent = all.find((r) => r.id === lib.recent)
  const picks = [
    ...new Set([...(recent ? [recent] : []), ...['dawn', 'reading', 'sleep', 'exhale'].map(getFeatured)]),
  ].slice(0, 4)
  const index = slide % picks.length
  const hero = picks[index]
  const highlightRecent = recent === hero
  const [tab, setTab] = useState('직접 만든 루틴')
  const lists: Record<string, Routine[]> = {
    '직접 만든 루틴': lib.routines,
    즐겨찾기: all.filter((r) => lib.favorites.includes(r.id)),
    '최근 사용': Array.from(new Set([lib.recent, ...lib.history.map((h) => h.routine.id)])).flatMap((id) =>
      all.filter((r) => r.id === id),
    ),
  }
  const list = mine ? lists[tab] : catalog.filter((r) => cat === '전체' || cat === r.category)
  if (!mine && sort !== '추천순')
    list.sort((a, b) => (duration(a) - duration(b)) * (sort === '짧은 순' ? 1 : -1))
  const [touch, setTouch] = useState(0)
  const step = (dir: number) => setSlide((i) => (i + dir + picks.length) % picks.length)
  return (
    <>
      {!mine && (
        <section
          className="hero"
          aria-label="추천 루틴"
          onTouchStart={(e) => setTouch(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const delta = touch - e.changedTouches[0].clientX
            if (Math.abs(delta) > 70) step(Math.sign(delta))
          }}
        >
          <img className="hero-photo" key={hero.id} src={scenes(hero)} alt="" fetchPriority="high" />
          <div className="hero-intro" aria-live="polite">
            <div className="kicker">
              {highlightRecent ? <History size={18} /> : <Sunrise size={20} />}
              {highlightRecent ? '최근 루틴' : '오늘의 추천'}
            </div>
            <h1>{hero.name}</h1>
            <p>{captions[hero.category]}</p>
            <div className="hero-actions">
              <button className="btn hero-go" onClick={() => start(hero)}>
                <Play size={17} fill="currentColor" />
                {highlightRecent ? '다시 시작' : '바로 시작'}
                <span>{time(duration(hero))}</span>
              </button>
              <button className="hero-info" onClick={() => detail(hero)}>
                상세 보기
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
          <div className="hero-nav">
            <div className="dots">
              {picks.map((r, i) => (
                <button
                  key={r.id}
                  className={index === i ? 'current' : ''}
                  aria-label={r.name + ' 추천 보기'}
                  aria-pressed={index === i}
                  onClick={() => setSlide(i)}
                />
              ))}
            </div>
            <button className="circle" aria-label="이전 추천" onClick={() => step(-1)}>
              <ChevronLeft size={19} />
            </button>
            <button className="circle" aria-label="다음 추천" onClick={() => step(1)}>
              <ChevronRight size={19} />
            </button>
          </div>
        </section>
      )}
      <div className="section-head">
        <h2>{mine ? '내 루틴' : '루틴 둘러보기'}</h2>
        {mine ? (
          <button className="btn" onClick={create}>
            <Plus size={17} />새 루틴
          </button>
        ) : (
          <label className="sort">
            <ArrowDownWideNarrow size={16} />
            {sort}
            <ChevronDown size={15} />
            <select aria-label="루틴 정렬" value={sort} onChange={(e) => setSort(e.target.value)}>
              {['추천순', '짧은 순', '긴 순'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="filters" role="group" aria-label="루틴 분류">
        {mine
          ? Object.keys(lists).map((t) => (
              <button key={t} className="pill" aria-pressed={t === tab} onClick={() => setTab(t)}>
                {t} {lists[t].length}
              </button>
            ))
          : (['전체', ...categories] as const).map((t) => {
              const Icon = t === '전체' ? LayoutGrid : icons[t]
              return (
                <button className="pill" key={t} aria-pressed={cat === t} onClick={() => filter(t)}>
                  <Icon size={17} />
                  {t}
                </button>
              )
            })}
      </div>
      <div className="cards">
        {list.map((r) => {
          const fav = lib.favorites.includes(r.id)
          const Icon = icons[r.category]
          const voices = voiceCount(r)
          return (
            <article className="routine" key={r.id}>
              <button className="card-open" onClick={() => detail(r)} aria-label={r.name + ' 상세 보기'}>
                <div className="card-photo">
                  <img alt="" src={scenes(r)} />
                  <span>
                    <Clock3 size={13} />
                    {time(duration(r))}
                  </span>
                </div>
                <div className="card-info">
                  <h3>{r.name}</h3>
                  <div className="meta">
                    <Icon size={15} />
                    {r.category}
                    <i />
                    {voices ? (
                      <>
                        <Mic size={14} />
                        음성 {voices}개
                      </>
                    ) : r.ambience !== '없음' ? (
                      r.ambience
                    ) : r.category === '운동' ? (
                      r.blocks.reduce((n, b) => Math.max(n, b.repeat), 1) > 1 ? (
                        Math.max(...r.blocks.map((b) => b.repeat)) + '세트'
                      ) : (
                        '스트레칭'
                      )
                    ) : r.category === '공부' ? (
                      '집중과 휴식'
                    ) : r.category === '독서' ? (
                      '독서 타이머'
                    ) : r.category === '호흡' ? (
                      '호흡 안내'
                    ) : (
                      '종소리'
                    )}
                  </div>
                </div>
              </button>
              <button
                className="fav circle"
                aria-pressed={fav}
                aria-label={r.name + ' 즐겨찾기'}
                onClick={() => favorite(r)}
              >
                <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
              </button>
              <button className="card-play circle" aria-label={r.name + ' 시작'} onClick={() => start(r)}>
                <Play size={16} fill="currentColor" />
              </button>
            </article>
          )
        })}
      </div>
      {!list.length && (
        <div className="empty">
          <TimerReset size={38} />
          <h3>
            {tab === '즐겨찾기'
              ? '마음에 드는 루틴에 하트를 눌러보세요.'
              : tab === '최근 사용'
                ? '시작한 루틴이 여기에 표시됩니다.'
                : '나만의 루틴을 만들어 보세요.'}
          </h3>
          {tab === '직접 만든 루틴' ? (
            <button className="btn primary" onClick={create}>
              <Plus size={18} />
              루틴 만들기
            </button>
          ) : (
            <a className="btn" href="#/">
              루틴 둘러보기
            </a>
          )}
        </div>
      )}
    </>
  )
}
