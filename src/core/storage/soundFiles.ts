import { type Library, type Routine } from '../types'

export function newId(): string {
  return crypto.randomUUID()
}

export async function audioDuration(blob: Blob): Promise<number> {
  if (blob.size === 0) throw new Error('소리 파일이 비어 있어요.')
  const webkitWindow = window as Window & { webkitOfflineAudioContext?: typeof OfflineAudioContext }
  const OfflineContext = window.OfflineAudioContext ?? webkitWindow.webkitOfflineAudioContext
  if (!OfflineContext) throw new Error('이 브라우저에서는 소리 파일을 확인할 수 없어요.')
  try {
    const context = new OfflineContext(1, 1, 44100)
    const decoded = await context.decodeAudioData(await blob.arrayBuffer())
    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0) throw new Error()
    return decoded.duration
  } catch {
    throw new Error('이 기기에서 재생할 수 없는 소리예요. MP3, WAV 또는 M4A 파일을 선택해 주세요.')
  }
}
export function soundReferences(routine: Routine): string[] {
  const voices = routine.blocks.flatMap((block) =>
    block.steps.flatMap((step) => step.cues.flatMap((cue) => (cue.soundId ? [cue.soundId] : []))),
  )
  return routine.trackId ? [routine.trackId, ...voices] : voices
}

export function remapSounds(routine: Routine, mapper: (id: string) => string | undefined): Routine {
  const trackId = routine.trackId ? mapper(routine.trackId) : undefined
  return {
    ...routine,
    trackId,
    ambience: routine.ambience === '내 음악' && !trackId ? '없음' : routine.ambience,
    blocks: routine.blocks.map((block) => ({
      ...block,
      steps: block.steps.map((step) => ({
        ...step,
        cues: step.cues
          .map((cue) => (cue.soundId ? { ...cue, soundId: mapper(cue.soundId) } : cue))
          .filter((cue) => cue.soundId || cue.text.trim()),
      })),
    })),
  }
}

export function routinesUsingSound(library: Library, id: string): Routine[] {
  return library.routines.filter((routine) => soundReferences(routine).includes(id))
}

export function deleteSound(library: Library, id: string): Library {
  const remove = (soundId: string) => (soundId === id ? undefined : soundId)
  return {
    ...library,
    sounds: library.sounds.filter((sound) => sound.id !== id),
    routines: library.routines.map((routine) => remapSounds(routine, remove)),
    history: library.history.map((session) => ({
      ...session,
      routine: remapSounds(session.routine, remove),
    })),
  }
}
