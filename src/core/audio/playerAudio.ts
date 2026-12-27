import type { Levels, Routine, Segment, Sound } from '../types'
import type { Landscape } from './ambience'
import { Background } from './background'
import { createBreathGuide } from './breathGuide'
import { breathChimesEnabled } from '../timer/breathing'
import { TextureBank } from './textureBank'
import { moktakBuffer } from './instruments/moktak'
import { readAloud } from '../speech/speech'
import { metal } from './instruments/metals'

import { score, type ScoreEvent } from '../timer/score'

const duckLevel = 0.22
const duckAttackSeconds = 0.1

function gain(ctx: AudioContext, output: AudioNode, level = 1) {
  const node = ctx.createGain()
  node.gain.value = level
  node.connect(output)
  return node
}

function strike(
  ctx: AudioContext,
  bus: GainNode,
  time: number,
  type: 'bell' | 'tick' | 'end',
  signal: Routine['signal'],
  soft = false,
) {
  const tick = type === 'tick'
  if (!tick && (signal === '팅샤' || signal === '공')) {
    const length = type === 'end' ? 4 : soft ? 1.25 : 2.5
    metal(ctx, signal, gain(ctx, bus, soft ? 0.24 : 0.8), time, 0)(0, length, 65)
    return
  }
  if (!tick && signal === '목탁') {
    const source = ctx.createBufferSource()
    source.buffer = moktakBuffer(ctx)
    source.connect(soft ? gain(ctx, bus, 0.48) : bus)
    source.start(time)
    return
  }
  const base = tick ? 720 : type === 'end' ? 523.25 : 659.25
  const length = tick ? 0.14 : type === 'end' ? 2 : 1
  for (const [ratio, level] of tick
    ? [[1, 0.09]]
    : [
        [1, 0.14],
        [2.01, 0.04],
        [3.96, 0.012],
      ]) {
    const source = ctx.createOscillator()
    source.frequency.value = base * ratio
    const volume = gain(ctx, bus, 0)
    volume.gain.setValueAtTime(0, time)
    volume.gain.linearRampToValueAtTime(level, time + 0.009)
    volume.gain.exponentialRampToValueAtTime(0.00001, time + length / Math.sqrt(ratio))
    source.connect(volume)
    source.start(time)
    source.stop(time + length)
  }
}

type Graph = {
  start: number
  cursor: number
  master: GainNode
  voice: GainNode
  bell: GainNode
  breath?: ReturnType<typeof createBreathGuide>
  bg: GainNode
  background: Background
  duck: GainNode
  speechBus: GainNode
  sources: Set<AudioBufferSourceNode>
}

/** One graph per uninterrupted stretch of playback. Disconnecting it cancels
 * the whole lookahead window, including decodes that are still in flight. */
export class PlayerAudio {
  private ctx?: AudioContext
  private graph?: Graph
  private bank = new TextureBank()
  private landscape: Landscape
  private buffers = new Map<string, Promise<AudioBuffer>>()
  private events: ScoreEvent[]
  private breaths: Segment[]
  private natural = false
  private scripts: Extract<ScoreEvent, { kind: 'voice' }>[]
  private spoken = 0
  private speech?: { stop: () => void; until: number }
  get reading() {
    return !!this.speech
  }
  private routine: Routine
  private total: number
  private warn: (message: string) => void
  private sounds: Sound[]

  constructor(r: Routine, segments: Segment[], sounds: Sound[], warn: (message: string) => void) {
    this.routine = r
    this.sounds = sounds
    this.landscape = r
    this.events = score(r, segments, sounds)
    this.breaths = breathChimesEnabled(r) ? segments.filter((s) => s.breath) : []
    this.scripts = this.events.filter(
      (e): e is Extract<ScoreEvent, { kind: 'voice' }> => e.kind === 'voice' && 'text' in e.sound,
    )
    this.total = segments.at(-1)?.end ?? 0
    this.warn = warn
  }

  unlock() {
    try {
      const ctx = (this.ctx ??= new AudioContext())
      ctx.onstatechange = () => {
        if (ctx.state !== 'running' && this.ctx === ctx) this.cancel()
      }
      if (ctx.state !== 'running') {
        void ctx.resume().catch(() => {
          if (this.ctx === ctx) this.warn('소리가 일시 정지됐어요. 재생 버튼을 다시 눌러 주세요.')
        })
      }
    } catch {
      this.warn('이 브라우저에서 소리를 재생할 수 없어 타이머만 진행해요.')
    }
  }

  changeBackground(value: Landscape) {
    this.landscape = value
    this.graph?.background.update(value)
  }
  setNatural(value: boolean) {
    this.natural = value
    if (value && this.graph) {
      this.graph.breath?.stop()
      this.graph.breath = undefined
    }
  }
  mix(levels: Levels, muted: boolean) {
    if (muted || !levels.voice) this.stopReading()
    const graph = this.graph
    if (!graph) return
    const now = graph.master.context.currentTime
    for (const k of ['voice', 'bell', 'bg'] as const) {
      graph[k].gain.setTargetAtTime(levels[k] / 100, now, 0.012)
    }
    graph.master.gain.setTargetAtTime(muted ? 0 : 1, now, 0.006)
  }

  private build(ctx: AudioContext, position: number, levels: Levels, muted: boolean) {
    const now = ctx.currentTime
    const start = now - position
    const master = gain(ctx, ctx.destination, muted ? 0 : 1)
    const fade = Math.min(this.total, this.routine.fade)
    const envelope = gain(ctx, master)
    const end = start + this.total
    const remaining = this.total - position
    envelope.gain.setValueAtTime(fade ? Math.min(1, remaining / fade) : 1, now)
    if (fade && remaining > fade) envelope.gain.setValueAtTime(1, end - fade)
    if (fade) envelope.gain.linearRampToValueAtTime(0, end)
    const bg = gain(ctx, envelope, levels.bg / 100)
    const speechBus = gain(ctx, bg)
    const duck = gain(ctx, speechBus)
    const graph: Graph = {
      master,
      start,
      bg,
      cursor: 0,
      sources: new Set(),
      voice: gain(ctx, envelope, levels.voice / 100),
      bell: gain(ctx, envelope, levels.bell / 100),
      duck,
      speechBus,
      background: new Background(ctx, this.bank, duck, start, end, this.sounds, this.warn),
    }
    graph.background.update(this.landscape)
    return graph
  }

  private async speak(ctx: AudioContext, graph: Graph, time: number, sound: Sound) {
    try {
      let pending = this.buffers.get(sound.id)
      if (!pending) {
        pending = sound.blob.arrayBuffer().then((data) => ctx.decodeAudioData(data))
        this.buffers.set(sound.id, pending)
      }
      const buffer = await pending
      if (graph !== this.graph) return
      const when = Math.max(time, ctx.currentTime)
      const offset = when - time
      const length = Math.min(buffer.duration, sound.seconds)
      if (offset >= length) return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(graph.voice)
      graph.duck.gain.setTargetAtTime(duckLevel, when, duckAttackSeconds)
      graph.duck.gain.setTargetAtTime(1, time + length, 0.22)
      source.start(when, offset, length - offset)
      graph.sources.add(source)
      source.onended = () => graph.sources.delete(source)
    } catch {
      this.buffers.delete(sound.id)
      if (graph === this.graph) this.warn('안내 음성을 재생할 수 없어요. 소리함에서 파일을 확인해 주세요.')
    }
  }

  private stopReading() {
    this.speech?.stop()
    this.speech = undefined
    this.graph?.speechBus.gain.setTargetAtTime(1, this.graph.master.context.currentTime, 0.16)
  }
  sync(position: number, levels: Levels, muted: boolean, starting = false) {
    const ctx = this.ctx
    if (!ctx) return
    if (ctx.state !== 'running' && !starting) {
      this.cancel()
      return
    }
    // Audio time can freeze independently of the session clock during a call.
    if (this.graph && Math.abs(ctx.currentTime - this.graph.start - position) > 0.16) this.cancel()
    const graph = (this.graph ??= this.build(ctx, position, levels, muted))
    if (!this.natural && this.breaths.length) {
      graph.breath ??= createBreathGuide(graph.bell, graph.start, this.breaths)
      graph.breath.sync(position)
    }
    // Speech synthesis starts immediately, outside Web Audio's lookahead.
    if (this.speech && position >= this.speech.until) this.stopReading()
    while (this.spoken < this.scripts.length && this.scripts[this.spoken].at <= position) {
      const event = this.scripts[this.spoken++]
      if (
        muted ||
        levels.voice === 0 ||
        position - event.at > 0.5 ||
        position >= event.until ||
        !('text' in event.sound)
      )
        continue
      this.stopReading()
      graph.speechBus.gain.setTargetAtTime(duckLevel, ctx.currentTime, duckAttackSeconds)
      const stop = readAloud(event.sound.text, levels.voice, (msg) => {
        if (this.graph !== graph) return
        this.stopReading()
        if (msg) this.warn(msg)
      })
      this.speech = { stop, until: event.until }
    }
    while (graph.cursor < this.events.length) {
      const event = this.events[graph.cursor]
      if (event.at > position + 3) break
      graph.cursor++
      const time = graph.start + event.at
      if (event.kind === 'voice') {
        if ('blob' in event.sound && event.at + event.sound.seconds > position)
          void this.speak(ctx, graph, time, event.sound)
      } else if (event.at >= position) {
        strike(ctx, graph.bell, Math.max(ctx.currentTime, time), event.kind, this.routine.signal, event.soft)
      }
    }
  }

  cancel() {
    this.stopReading()
    this.spoken = 0
    if (!this.graph) return
    this.graph.master.disconnect()
    this.graph.background.stop()
    for (const source of this.graph.sources) source.stop()
    this.graph = undefined
  }

  close(endLevel = 0) {
    this.cancel()
    const ctx = this.ctx
    if (!ctx) return
    this.ctx = undefined
    this.buffers.clear()
    this.bank = new TextureBank()
    const release = () => {
      void ctx.close().catch(() => {})
    }
    if (endLevel > 0 && ctx.state === 'running' && this.routine.endBell && this.routine.category !== '수면') {
      strike(ctx, gain(ctx, ctx.destination, endLevel / 100), ctx.currentTime, 'end', this.routine.signal)
      window.setTimeout(release, this.routine.signal === '팅샤' || this.routine.signal === '공' ? 4100 : 2100)
    } else release()
  }
}
