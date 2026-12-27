const percent = (label: string, initial: number) => ({ label, min: 0, max: 100, initial, unit: '%' })
const seconds = (label: string, initial: number) => ({ label, min: 4, max: 16, initial, unit: '초' })
const width = percent('공간감', 65)
const pitch = { label: '음높이', min: -12, max: 12, initial: 0, unit: '반음' }
const melody = {
  label: '멜로디',
  min: 0,
  max: 3,
  initial: 0,
  unit: '',
  choices: ['없음', '아침 햇살', '달빛 산책', '물결'],
}
const rhythm = {
  label: '리듬',
  min: 0,
  max: 2,
  initial: 0,
  unit: '',
  choices: ['한 번 치기', '두 번 치기', '세 번 치기'],
}
const tempo = { label: '멜로디 속도', min: 50, max: 150, initial: 100, unit: '%' }
export type Control = typeof pitch & { choices?: string[] }

type Definition = {
  group: '자연음' | '악기음 · 선율' | '악기음 · 타종' | '소음'
  cover: string
  icon: string
  controls: readonly Control[]
  tune?: { tonic: number; preset: 1 | 2 | 3; order: number }
  immediate?: boolean
}

// Keys are persisted in routines and backups. Keep control positions stable.
export const soundscapes = {
  빗소리: {
    group: '자연음',
    cover: 'rain',
    icon: 'CloudRain',
    controls: [percent('빗줄기 세기', 65), percent('물방울 소리', 50), percent('밝기', 55)],
  },
  파도: {
    group: '자연음',
    cover: 'exhale',
    icon: 'Waves',
    controls: [seconds('파도 간격', 8), percent('파도 높이', 70), percent('물거품 소리', 45)],
  },
  시냇물: {
    group: '자연음',
    cover: 'study',
    icon: 'Droplets',
    controls: [percent('유속', 45), percent('물방울 소리', 60), percent('맑기', 60)],
  },
  숲속: {
    group: '자연음',
    cover: 'scan',
    icon: 'Trees',
    controls: [percent('새소리', 50), percent('잎사귀 소리', 65), percent('바람 세기', 40)],
  },
  장작불: {
    group: '자연음',
    cover: 'interval',
    icon: 'Flame',
    controls: [percent('불길 세기', 55), percent('장작 튀는 소리', 50), percent('따뜻함', 65)],
  },
  산들바람: {
    group: '자연음',
    cover: 'stretch',
    icon: 'Wind',
    controls: [percent('바람 세기', 60), seconds('바람 주기', 10), percent('나뭇잎 소리', 45)],
  },
  칼림바: {
    group: '악기음 · 선율',
    cover: 'reading',
    icon: 'Piano',
    tune: { tonic: 392, preset: 1, order: 3 },
    immediate: true,
    controls: [pitch, percent('맑기', 65), percent('울림', 45), melody, tempo],
  },
  핸드팬: {
    group: '악기음 · 선율',
    cover: 'dawn',
    icon: 'Disc3',
    tune: { tonic: 146.83, preset: 3, order: 4 },
    immediate: true,
    controls: [pitch, percent('배음', 75), percent('울림', 60), melody, tempo],
  },
  '대나무 피리': {
    group: '악기음 · 선율',
    cover: 'scan',
    icon: 'AudioWaveform',
    tune: { tonic: 293.66, preset: 2, order: 5 },
    controls: [pitch, percent('숨소리', 40), percent('비브라토', 35), melody, tempo],
  },
  모노코드: {
    group: '악기음 · 선율',
    cover: 'study',
    icon: 'AlignVerticalDistributeCenter',
    tune: { tonic: 130.81, preset: 2, order: 6 },
    controls: [pitch, percent('배음', 65), percent('울림', 72), melody, tempo],
  },
  풍경소리: {
    group: '악기음 · 선율',
    cover: 'natural',
    icon: 'BellRing',
    tune: { tonic: 523.25, preset: 3, order: 1 },
    controls: [pitch, percent('울림', 55), percent('바람 세기', 25), melody, tempo],
  },
  '앰비언트 패드': {
    group: '악기음 · 선율',
    cover: 'sleep',
    icon: 'Music2',
    tune: { tonic: 261.63, preset: 1, order: 0 },
    controls: [pitch, percent('화음', 55), percent('일렁임', 45), melody, tempo],
  },
  목탁: {
    group: '악기음 · 타종',
    cover: 'walk',
    icon: 'Drum',
    immediate: true,
    controls: [pitch, { ...seconds('타종 간격', 3), min: 1 }, percent('울림', 50), rhythm],
  },
  팅샤: {
    group: '악기음 · 타종',
    cover: 'stretch',
    icon: 'CircleDashed',
    immediate: true,
    controls: [pitch, seconds('타종 간격', 8), percent('울림', 55)],
  },
  공: {
    group: '악기음 · 타종',
    cover: 'focus',
    icon: 'Disc',
    immediate: true,
    controls: [pitch, seconds('타종 간격', 12), percent('울림', 75)],
  },
  싱잉볼: {
    group: '악기음 · 타종',
    cover: 'sit',
    icon: 'CircleDot',
    tune: { tonic: 220, preset: 2, order: 2 },
    controls: [pitch, seconds('타종 간격', 10), percent('울림', 65), melody],
  },
  '크리스털 싱잉볼': {
    group: '악기음 · 타종',
    cover: 'equal',
    icon: 'Gem',
    tune: { tonic: 329.63, preset: 1, order: 7 },
    controls: [pitch, seconds('타종 간격', 6), percent('울림', 70), melody],
  },
  '백색 소음': { group: '소음', cover: 'box', icon: 'AudioLines', controls: [percent('밝기', 90), width] },
  '분홍색 소음': {
    group: '소음',
    cover: 'kind',
    icon: 'AudioLines',
    controls: [percent('부드러움', 40), width],
  },
  '갈색 소음': {
    group: '소음',
    cover: 'walk',
    icon: 'AudioLines',
    controls: [percent('저음 깊이', 60), width],
  },
} as const satisfies Record<string, Definition>
export type Soundscape = keyof typeof soundscapes
export type Ambience = Soundscape | '없음' | '내 음악'

export type Instrument = {
  [K in Soundscape]: (typeof soundscapes)[K] extends { tune: unknown } ? K : never
}[Soundscape]
export function melodic(kind: Ambience): kind is Instrument {
  return isSoundscape(kind) && 'tune' in soundscapes[kind]
}
export function isBowl(kind: Instrument) {
  return soundscapes[kind].group === '악기음 · 타종'
}
export function isSoundscape(value: unknown): value is Soundscape {
  return typeof value === 'string' && Object.hasOwn(soundscapes, value)
}
const names = Object.keys(soundscapes) as Soundscape[]
export const groups: Record<string, Soundscape[]> = {}
for (const name of names) (groups[soundscapes[name].group] ??= []).push(name)
export const instruments = names
  .filter(melodic)
  .sort((a, b) => soundscapes[a].tune.order - soundscapes[b].tune.order)

export type NatureSound = {
  [K in Soundscape]: (typeof soundscapes)[K]['group'] extends '자연음' | '소음' ? K : never
}[Soundscape]
export type InstrumentSound = Exclude<Soundscape, NatureSound>
export function isNature(kind: Soundscape): kind is NatureSound {
  const { group } = soundscapes[kind]
  return group === '자연음' || group === '소음'
}
