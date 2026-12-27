import type { Ambience, Block, Category, Routine, Step } from './types'
import { guidedCue, type GuideId } from './speech/guides'
import { suggested } from './audio/ambience'

export const defaults = {
  명상: 'dawn',
  호흡: 'exhale',
  운동: 'interval',
  수면: 'sleep',
  공부: 'study',
  독서: 'reading',
}
export const scenes = (r: Routine) =>
  './scenes/' + (catalog.some((p) => p.id === r.id) ? r.id : defaults[r.category]) + '.webp'
export const clock = (t: number) =>
  [Math.floor(Math.max(t, 0) / 60), Math.max(0, Math.floor(t)) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export const time = (n: number) =>
  [
    n >= 3600 ? Math.floor(n / 3600) + '시간' : '',
    n % 3600 >= 60 ? Math.floor((n % 3600) / 60) + '분' : '',
    n % 60 || n === 0 ? Math.floor(n % 60) + '초' : '',
  ]
    .filter(Boolean)
    .join(' ')
export const voiceCount = (r: Routine) =>
  r.blocks.flatMap((b) => b.steps.flatMap((s) => s.cues)).filter((c) => c.soundId).length
export const defaultAmbience: Record<Category, Ambience> = {
  명상: '숲속',
  호흡: '산들바람',
  운동: '앰비언트 패드',
  수면: '빗소리',
  공부: '분홍색 소음',
  독서: '장작불',
}
export const step = (name: string, seconds: number, text = '', breath?: number[], rest = false): Step => ({
  name,
  seconds,
  breath,
  rest,
  cues: text ? [{ text, offset: 0 }] : [],
})
const loop = (repeat: number, ...steps: Step[]) => ({ repeat, steps })
const guided = (name: string, seconds: number, id: GuideId, breath?: number[]): Step => ({
  ...step(name, seconds, '', breath),
  cues: [guidedCue(id)],
})
const wait = (seconds: number, id: GuideId = 'rest') => ({ ...guided('휴식', seconds, id), rest: true })
const routine = (
  id: string,
  category: Category,
  name: string,
  parts: (Block | Step)[],
  ambience: Ambience = defaultAmbience[category],
  fade = 0,
): Routine => ({
  id,
  category,
  name,
  blocks: parts.map((p) => ('steps' in p ? p : loop(1, p))),
  ambience,
  tuning: ambience === '앰비언트 패드' ? { [ambience]: suggested(ambience) } : undefined,
  fade,
  chimes: category !== '수면',
  endBell: category !== '수면',
  levels: { bg: 32, voice: 90, bell: 50 },
})
export const blank = () => routine(crypto.randomUUID(), '명상', '', [step('첫 구간', 60)], '없음')
export const catalog: Routine[] = [
  routine('exhale', '호흡', '긴 날숨 호흡', [guided('긴 날숨', 180, 'exhale', [4, 0, 6, 0])], '파도'),
  routine('scan', '명상', '바디 스캔 명상', [
    guided('자리 잡기', 60, 'posture'),
    {
      ...step('몸 살피기', 360),
      cues: (['feet', 'legs', 'belly', 'hands', 'shoulders', 'face'] as const).map((id, i) =>
        guidedCue(id, i * 60),
      ),
    },
    step('고요히 머물기', 180),
  ]),
  routine('interval', '운동', '인터벌 트레이닝', [
    guided('준비 운동', 60, 'warmup'),
    loop(8, guided('운동', 40, 'move'), wait(20)),
    guided('마무리 스트레칭', 60, 'cooldown'),
  ]),
  routine(
    'sleep',
    '수면',
    '하루를 놓아주는 밤',
    [
      {
        ...step('긴장 풀기', 300),
        cues: [guidedCue('tonight'), guidedCue('bed', 120)],
      },
      step('편안한 휴식', 1200),
      step('서서히 무음', 300),
    ],
    '빗소리',
    300,
  ),
  routine('study', '공부', '뽀모도로 집중', [guided('집중', 1500, 'focus'), wait(300, 'pause')]),
  routine('reading', '독서', '책을 여는 25분', [
    guided('호흡', 60, 'book', [4, 0, 6, 0]),
    guided('읽기', 1380, 'page'),
    guided('한 문장 고르기', 60, 'sentence'),
  ]),
  routine('equal', '호흡', '균등 호흡', [guided('균등 호흡', 180, 'equal', [5, 0, 5, 0])]),
  routine('kind', '명상', '자애 명상', [
    guided('나에게', 120, 'self'),
    guided('소중한 사람에게', 120, 'other'),
    guided('우리 모두에게', 120, 'all'),
  ]),
  routine('box', '호흡', '박스 호흡', [guided('박스 호흡', 192, 'box', [4, 4, 4, 4])]),
  {
    ...routine('sit', '명상', '무안내 좌선', [guided('고요히 앉기', 600, 'posture')], '산들바람'),
    voiceEnabled: false,
  },
  routine('natural', '호흡', '자연 호흡', [guided('자연 호흡', 180, 'natural')], '파도'),
  routine(
    'stretch',
    '운동',
    '온몸 스트레칭',
    ['목과 어깨', '손목과 팔', '등과 옆구리', '허벅지', '종아리'].map((t, i) =>
      guided(t, 60, (['neck', 'arms', 'back', 'thighs', 'calves'] as const)[i]),
    ),
  ),
  routine('sprint', '운동', '타바타 8세트', [loop(8, guided('운동', 20, 'move'), wait(10))]),
  routine(
    'rain',
    '수면',
    '파도에 기대어',
    [guided('호흡 이완', 180, 'relax'), step('잠들기', 720)],
    '파도',
    180,
  ),
  routine('focus', '공부', '깊은 몰입', [guided('몰입', 3000, 'start'), wait(600, 'pause')], '갈색 소음'),
  {
    ...routine('story', '독서', '고요한 독서', [guided('책 읽기', 1800, 'page')], '갈색 소음'),
    voiceEnabled: false,
  },
  routine('walk', '명상', '걷기 명상', [
    guided('자세 정돈', 60, 'stand'),
    guided('천천히 걷기', 480, 'walk'),
    guided('멈춰 서기', 60, 'still'),
  ]),
  routine(
    'dawn',
    '명상',
    '고요한 아침 명상',
    [
      guided('자리 잡기', 30, 'settle'),
      {
        ...step('호흡 관찰', 270),
        cues: [guidedCue('attention'), guidedCue('return', 120), guidedCue('finish', 258)],
      },
    ],
    '빗소리',
    15,
  ),
]
export const getFeatured = (id: string) => catalog.find((r) => r.id === id)!
export const captions: Record<Category, string> = {
  명상: '복잡한 생각을 내려놓고 지금 이 순간에 머물러 보세요.',
  호흡: '숨을 고르며 나만의 편안한 리듬을 찾아보세요.',
  운동: '운동과 휴식을 번갈아 가며 몸을 깨워보세요.',
  수면: '하루의 긴장을 풀고 편안한 잠을 준비하세요.',
  공부: '한 가지 일에 온전히 집중하는 시간을 가져보세요.',
  독서: '잠시 화면을 내려놓고 책 속으로 들어가 보세요.',
}
