import { type Landscape, type Soundscape, values, isSoundscape, melodic, type Composition } from './ambience'
import type { Sound } from '../types'

import { soundscapes, isNature } from './instruments/registry'
import { createLayerGraph } from './layerGraph'
import { instrument } from './instruments/renderInstrument'
import { nature } from './renderNature'
import type { TextureBank } from './textureBank'

// All slider gestures target AudioParams on the current layer. Only switching
// soundscape replaces nodes, downstream of the voice and cue scheduler.
function layer(
  ctx: BaseAudioContext,
  bank: TextureBank,
  kind: Soundscape,
  bus: AudioNode,
  origin: number,
  end: number,
  resume: boolean,
  pattern: number,
  composition?: Composition,
) {
  const graph = createLayerGraph(ctx, bank, bus, origin, end, resume)
  const { out } = graph
  const apply = isNature(kind) ? nature(kind, graph) : instrument(kind, graph, pattern, composition)
  const t = ctx.currentTime
  const spec = soundscapes[kind]
  const fadeIn = 'immediate' in spec ? 0 : 0.22
  out.gain.setValueAtTime(fadeIn ? 0 : 1, t)
  if (fadeIn) out.gain.linearRampToValueAtTime(1, t + fadeIn)
  return {
    kind,
    pattern,
    composition,
    tune: ([a, b, c, , tempo = 100]: number[]) => {
      apply(a, b, c, tempo)
      graph.finishUpdate()
    },
    stop(immediate: boolean) {
      const at = ctx.currentTime
      if (immediate) out.disconnect()
      else {
        out.gain.cancelScheduledValues(at)
        out.gain.setValueAtTime(fadeIn ? Math.min(1, (at - t) / fadeIn) : 1, at)
        out.gain.linearRampToValueAtTime(0, at + 0.2)
      }
      graph.stop(immediate ? at : at + 0.21)
    },
  }
}

export class Background {
  private active?: ReturnType<typeof layer>
  private track?: { id: string; source: AudioBufferSourceNode }
  private initial = true
  constructor(
    private ctx: BaseAudioContext,
    private bank: TextureBank,
    private bus: AudioNode,
    private origin: number,
    private end = Infinity,
    private sounds: Sound[] = [],
    private warn: (message: string) => void = () => {},
  ) {}
  private async playTrack(id: string, origin: number) {
    const sound = this.sounds.find((s) => s.id === id)
    if (!sound) return this.warn('소리함에서 음악을 다시 선택해 주세요.')
    const source = this.ctx.createBufferSource()
    this.track = { id, source }
    try {
      const buffer = await this.bank.music(this.ctx, sound)
      if (this.track?.source !== source || this.ctx.currentTime >= this.end) return
      source.buffer = buffer
      source.loop = true
      source.connect(this.bus)
      const now = this.ctx.currentTime
      source.start(now, Math.max(0, now - origin) % buffer.duration)
      if (Number.isFinite(this.end)) source.stop(this.end)
    } catch {
      if (this.track?.source === source) this.warn('음악을 재생할 수 없어요. 소리함의 파일을 확인해 주세요.')
    }
  }
  private stopTrack() {
    const source = this.track?.source
    this.track = undefined
    if (source?.buffer) {
      source.disconnect()
      source.stop()
    }
  }
  update({ ambience, tuning, composition, trackId }: Landscape) {
    if (this.track && (ambience !== '내 음악' || trackId !== this.track.id)) this.stopTrack()
    if (ambience === '내 음악' && trackId && !this.track)
      void this.playTrack(
        trackId,
        this.initial && Number.isFinite(this.end) ? this.origin : this.ctx.currentTime,
      )
    const settings = isSoundscape(ambience) ? values(ambience, tuning) : []
    const custom = melodic(ambience) ? composition : undefined
    const pattern = custom ? 4 : (settings[3] ?? 0)
    if (
      ambience !== this.active?.kind ||
      pattern !== this.active?.pattern ||
      custom !== this.active?.composition
    ) {
      this.active?.stop(false)
      this.active = !isSoundscape(ambience)
        ? undefined
        : layer(
            this.ctx,
            this.bank,
            ambience,
            this.bus,
            this.origin,
            this.end,
            this.initial && Number.isFinite(this.end),
            pattern,
            custom,
          )
    }
    this.initial = false
    this.active?.tune(settings)
  }
  stop() {
    this.stopTrack()
    this.active?.stop(true)
    this.active = undefined
  }
}
