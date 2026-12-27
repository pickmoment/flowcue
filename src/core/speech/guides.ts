import clips from './guide-texts.json'
import type { Cue, Routine, Sound, GuideId } from '../types'

export type { GuideId } from '../types'

export const guideIds = Object.keys(clips) as GuideId[]
export function isGuideId(id: unknown): id is GuideId {
  return typeof id === 'string' && Object.hasOwn(clips, id)
}
export function guide(id: GuideId) {
  const info = clips[id]
  return { ...speechClip(info.text), id: 'guide:' + id, category: info.category }
}
export function speechClip(text: string) {
  return { id: 'text:' + text, text, name: text, seconds: Math.max(1.5, text.length / 4.7) }
}
export function guidedCue(guideId: GuideId, offset = 0): Cue {
  return { guideId, text: clips[guideId].text, offset }
}
export type Clip = Sound | ReturnType<typeof speechClip>
export function guideFor(cue: Cue) {
  if (!cue.soundId && cue.guideId) return guide(cue.guideId)
  if (!cue.soundId && cue.read && cue.text.trim()) return speechClip(cue.text)
}
export function setVoice(target: Cue, clip: Cue) {
  if (clip.guideId || target.guideId || clip.read) target.text = clip.text
  target.read = clip.read
  target.guideId = clip.guideId
  target.soundId = clip.soundId
}
export function guideCount(r: Routine) {
  return r.blocks.flatMap((b) => b.steps.flatMap((s) => s.cues)).filter(guideFor).length
}
