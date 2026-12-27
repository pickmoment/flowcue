import type { Sound } from '../../core/types'
import { download } from '../../shared/fileUtils'

export const typesByExtension: Record<string, string> = {
  aac: 'audio/aac',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
  caf: 'audio/x-caf',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  mp4: 'audio/mp4',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
}
const extensionsByType: Record<string, string> = {
  'audio/aac': 'aac',
  'audio/aiff': 'aiff',
  'audio/flac': 'flac',
  'audio/m4a': 'm4a',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/webm': 'webm',
  'audio/x-aiff': 'aiff',
  'audio/x-caf': 'caf',
  'audio/x-m4a': 'm4a',
  'audio/x-wav': 'wav',
  'video/webm': 'webm',
}
export const acceptedAudio = [
  'audio/*',
  ...Object.keys(typesByExtension).map((extension) => `.${extension}`),
].join(',')
export function downloadAudio(sound: Sound) {
  const extension = extensionsByType[sound.blob.type.split(';')[0]] ?? 'audio'
  const title = sound.name.replace(/[<>:"/\\|?*]/g, '_').replace(/[. ]+$/, '') || '녹음'
  download(sound.blob, `${title}.${extension}`)
}
