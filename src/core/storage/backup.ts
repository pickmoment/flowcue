import { categories, type Library, type Routine, type Session, type Sound } from '../types'
import { validLandscape, validComposition } from '../audio/ambience'
import { isGuideId } from '../speech/guides'
import { audioDuration, newId, remapSounds, soundReferences } from './soundFiles'

const backupFormat = 'flowcue-backup'
const backupVersion = 1
type StoredSound = Omit<Sound, 'blob'> & { data: string; mime: string }

function encodeSound(sound: Sound): Promise<StoredSound> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const url = String(reader.result)
      resolve({
        id: sound.id,
        name: sound.name,
        seconds: sound.seconds,
        data: url.slice(url.indexOf(',') + 1),
        mime: sound.blob.type,
      })
    }
    reader.readAsDataURL(sound.blob)
  })
}

export async function exportLibrary(library: Library): Promise<Blob> {
  const sounds: StoredSound[] = []
  for (const sound of library.sounds) sounds.push(await encodeSound(sound))
  return new Blob(
    [
      JSON.stringify({
        format: backupFormat,
        version: backupVersion,
        library: { ...library, sounds },
      }),
    ],
    { type: 'application/json' },
  )
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isText = (value: unknown): value is string => typeof value === 'string'
const isName = (value: unknown): value is string => isText(value) && value.trim().length > 0
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'
const numberBetween = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max

const listOf = <T>(value: unknown, check: (item: unknown) => item is T): value is T[] =>
  Array.isArray(value) && value.every(check)

const optional = <T>(value: unknown, check: (item: unknown) => item is T): value is T | undefined =>
  value === undefined || check(value)

function validRoutine(value: unknown): value is Routine {
  if (!isRecord(value) || !isName(value.id) || !isName(value.name)) return false
  if (!categories.some((category) => category === value.category)) return false
  if (!validLandscape(value.ambience, value.tuning, value.composition, value.trackId)) return false
  if (!optional(value.voiceEnabled, isBoolean) || !optional(value.breathChimes, isBoolean)) return false
  if (value.signal !== undefined && !['종소리', '목탁', '팅샤', '공'].some((name) => name === value.signal))
    return false
  if (!isBoolean(value.chimes) || !isBoolean(value.endBell) || !numberBetween(value.fade)) return false
  if (!isRecord(value.levels)) return false
  if (
    ![value.levels.voice, value.levels.bg, value.levels.bell].every((level) => numberBetween(level, 0, 100))
  )
    return false
  if (!Array.isArray(value.blocks) || !value.blocks.length) return false

  return value.blocks.every((block) => {
    if (!isRecord(block) || !numberBetween(block.repeat, 1, 1000) || !Number.isInteger(block.repeat))
      return false
    if (!Array.isArray(block.steps) || !block.steps.length) return false
    return block.steps.every((step) => {
      if (!isRecord(step) || !isName(step.name) || !numberBetween(step.seconds, Number.MIN_VALUE, 86400))
        return false
      if (!optional(step.rest, isBoolean)) return false
      if (
        step.breath !== undefined &&
        (!Array.isArray(step.breath) ||
          step.breath.length !== 4 ||
          !step.breath.every((time, index) => numberBetween(time, index % 2 === 0 ? Number.MIN_VALUE : 0)))
      )
        return false
      if (!Array.isArray(step.cues)) return false
      return step.cues.every(
        (cue) =>
          isRecord(cue) &&
          isText(cue.text) &&
          numberBetween(cue.offset) &&
          optional(cue.soundId, isName) &&
          optional(cue.guideId, isGuideId) &&
          optional(cue.read, isBoolean) &&
          optional(cue.fromEnd, isBoolean) &&
          optional(cue.firstOnly, isBoolean),
      )
    })
  })
}

function validSession(value: unknown): value is Session {
  return (
    isRecord(value) &&
    isName(value.id) &&
    validRoutine(value.routine) &&
    numberBetween(value.started) &&
    numberBetween(value.elapsed) &&
    numberBetween(value.focused) &&
    numberBetween(value.skipped) &&
    numberBetween(value.pauses) &&
    isBoolean(value.complete) &&
    isText(value.note)
  )
}

function validSound(value: unknown): value is StoredSound {
  return (
    isRecord(value) &&
    isName(value.id) &&
    isName(value.name) &&
    isName(value.data) &&
    isText(value.mime) &&
    numberBetween(value.seconds, Number.MIN_VALUE)
  )
}

function checkUnique(items: { id: string }[]) {
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    throw new Error('백업에 중복된 항목이 있어요.')
  }
}

export async function readBackup(file: Blob): Promise<Library> {
  let backup: unknown
  try {
    backup = JSON.parse(await file.text())
  } catch {
    throw new Error('백업 파일을 읽을 수 없어요. Flowcue에서 내보낸 파일을 선택해 주세요.')
  }
  if (!isRecord(backup) || backup.format !== backupFormat || backup.version !== backupVersion) {
    throw new Error('지원하는 Flowcue 백업 형식이 아니에요.')
  }

  const library = backup.library
  if (
    !isRecord(library) ||
    !listOf(library.routines, validRoutine) ||
    (library.melodies !== undefined && !listOf(library.melodies, validComposition)) ||
    !listOf(library.sounds, validSound) ||
    !listOf(library.history, validSession) ||
    !listOf(library.favorites, isName) ||
    !isText(library.recent)
  ) {
    throw new Error('백업 항목이 누락되었거나 형식이 올바르지 않아요.')
  }
  const { routines, sounds, history, favorites, recent } = library
  checkUnique(routines)
  checkUnique(sounds)
  checkUnique(history)
  const melodies = library.melodies ?? []
  checkUnique(melodies)
  const melodyIds = new Map<string, string>()
  function copyMelody(song: (typeof melodies)[number]) {
    if (!melodyIds.has(song.id)) melodyIds.set(song.id, newId())
    return { ...song, id: melodyIds.get(song.id)! }
  }
  const sourceIds = new Set(sounds.map((sound) => sound.id))
  for (const routine of [...routines, ...history.map((session) => session.routine)]) {
    if (soundReferences(routine).some((id) => !sourceIds.has(id))) {
      throw new Error(`‘${routine.name}’에 연결된 소리가 백업에 없어요.`)
    }
  }

  const soundIds = new Map<string, string>()
  const copiedSounds: Sound[] = []
  for (const sound of sounds) {
    let bytes: Uint8Array<ArrayBuffer>
    try {
      const binary = atob(sound.data)
      bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    } catch {
      throw new Error(`‘${sound.name}’의 소리 데이터가 손상되었어요.`)
    }
    const blob = new Blob([bytes], { type: sound.mime })
    let duration: number
    try {
      duration = await audioDuration(blob)
    } catch {
      throw new Error(`‘${sound.name}’을 이 기기에서 재생할 수 없어요. 다른 형식으로 다시 가져와 주세요.`)
    }
    const id = newId()
    soundIds.set(sound.id, id)
    copiedSounds.push({ id, name: sound.name, blob, seconds: duration })
  }

  const routineIds = new Map(routines.map((routine) => [routine.id, newId()]))
  const copy = (routine: Routine) => ({
    ...remapSounds(routine, (id) => soundIds.get(id)),
    composition: routine.composition && copyMelody(routine.composition),
    id: routineIds.get(routine.id) ?? routine.id,
  })
  return {
    routines: routines.map(copy),
    melodies: melodies.map(copyMelody),
    sounds: copiedSounds,
    history: history.map((session) => ({ ...session, id: newId(), routine: copy(session.routine) })),
    favorites: favorites.map((id) => routineIds.get(id) ?? id),
    recent: routineIds.get(recent) ?? recent,
  }
}

export function mergeBackup(current: Library, imported: Library): Library {
  return {
    routines: [...current.routines, ...imported.routines],
    melodies: [...(current.melodies ?? []), ...(imported.melodies ?? [])],
    sounds: [...current.sounds, ...imported.sounds],
    history: [...current.history, ...imported.history].sort((a, b) => b.started - a.started),
    favorites: [...new Set([...current.favorites, ...imported.favorites])],
    recent: current.recent || imported.recent,
  }
}
