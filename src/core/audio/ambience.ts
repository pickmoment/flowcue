import { soundscapes, isSoundscape, melodic, type Soundscape, type Ambience } from './instruments/registry'

export {
  soundscapes,
  groups,
  instruments,
  isBowl,
  isSoundscape,
  melodic,
  type Soundscape,
  type Ambience,
  type Instrument,
  type Control,
} from './instruments/registry'

export type Composition = { id: string; name: string; notes: number[]; beats: number[] }
export const noteLimit = 64
export function validComposition(input: unknown): input is Composition {
  if (!input || typeof input !== 'object') return false
  const { id, name, notes, beats } = input as Composition
  return (
    typeof id === 'string' &&
    !!id.trim() &&
    typeof name === 'string' &&
    !!name.trim() &&
    Array.isArray(notes) &&
    Array.isArray(beats) &&
    notes.length === beats.length &&
    notes.length <= noteLimit &&
    notes.some((n) => n >= 0) &&
    notes.every((n) => Number.isInteger(n) && n >= -1 && n <= 12) &&
    beats.every((n) => Number.isInteger(n) && n >= 1 && n <= 4)
  )
}
export type Tuning = Partial<Record<Soundscape, number[]>>
export type Landscape = { ambience: Ambience; tuning?: Tuning; composition?: Composition; trackId?: string }
export function values(kind: Soundscape, tuning?: Tuning) {
  const saved = tuning?.[kind]
  return soundscapes[kind].controls.map((c, i) => saved?.[i] ?? c.initial)
}
// New selections can suggest a tune without changing older saved routines.
export function suggested(kind: Soundscape) {
  const notes = values(kind)
  if (melodic(kind)) notes[3] = soundscapes[kind].tune.preset
  return notes
}
export function validLandscape(kind: unknown, tuning: unknown, composition?: unknown, trackId?: unknown) {
  if (kind !== '없음' && kind !== '내 음악' && !isSoundscape(kind)) return false
  if (composition !== undefined && !validComposition(composition)) return false
  if ((kind === '내 음악' || trackId !== undefined) && (typeof trackId !== 'string' || !trackId.trim()))
    return false
  // The original backup format only stored the active sound.
  if (tuning === undefined) return true
  if (!tuning || typeof tuning !== 'object' || Array.isArray(tuning)) return false
  return Object.entries(tuning).every(([id, list]) => {
    if (!isSoundscape(id) || !Array.isArray(list)) return false
    const specs = soundscapes[id].controls
    return (
      (list.length === specs.length || (list.length === 3 && specs.length > 3)) &&
      specs
        .slice(0, list.length)
        .every(({ min, max }, i) => Number.isInteger(list[i]) && list[i] >= min && list[i] <= max)
    )
  })
}
