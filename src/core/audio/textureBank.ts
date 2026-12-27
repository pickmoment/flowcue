import type { Sound } from '../types'
import { texture, type Texture } from './textures'
import { moktakBuffer } from './instruments/moktak'

export class TextureBank {
  private recording?: { id: string; buffer: Promise<AudioBuffer> }
  music(ctx: BaseAudioContext, sound: Sound) {
    if (this.recording?.id !== sound.id) {
      this.recording = {
        id: sound.id,
        buffer: sound.blob.arrayBuffer().then((data) => ctx.decodeAudioData(data)),
      }
    }
    return this.recording.buffer
  }
  private buffers = new Map<Texture, AudioBuffer>()
  private wood?: AudioBuffer
  moktak(ctx: BaseAudioContext) {
    return (this.wood ??= moktakBuffer(ctx, true))
  }
  get(ctx: BaseAudioContext, kind: Texture) {
    let buffer = this.buffers.get(kind)
    if (!buffer) {
      buffer = texture(ctx, kind)
      this.buffers.set(kind, buffer)
    }
    return buffer
  }
}
