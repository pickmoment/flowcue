import type { Landscape, Composition } from './audio/ambience'
import type guideTexts from './speech/guide-texts.json'

export type GuideId = keyof typeof guideTexts
export const categories = ['명상', '호흡', '운동', '수면', '공부', '독서'] as const
export type Category = (typeof categories)[number]
export type { Ambience } from './audio/ambience'

export interface Cue {
  text: string
  soundId?: string
  guideId?: GuideId
  read?: boolean
  offset: number
  fromEnd?: boolean
  firstOnly?: boolean
}
export interface Step {
  name: string
  seconds: number
  breath?: number[]
  rest?: boolean
  cues: Cue[]
}
export interface Block {
  repeat: number
  steps: Step[]
}
export interface Levels {
  voice: number
  bg: number
  bell: number
}
export interface Routine extends Landscape {
  id: string
  name: string
  category: Category
  blocks: Block[]
  chimes: boolean
  breathChimes?: boolean
  signal?: '종소리' | '목탁' | '팅샤' | '공'
  endBell: boolean
  fade: number
  levels: Levels
  voiceEnabled?: boolean
}
export interface Sound {
  id: string
  name: string
  blob: Blob
  seconds: number
}
export interface Session {
  id: string
  routine: Routine
  started: number
  elapsed: number
  focused: number
  complete: boolean
  note: string
  skipped: number
  pauses: number
}
export interface Library {
  melodies?: Composition[]
  routines: Routine[]
  sounds: Sound[]
  history: Session[]
  favorites: string[]
  recent: string
}
export interface Segment extends Step {
  at: number
  end: number
  round: number
  rounds: number
  blockIndex: number
  stepIndex: number
}
