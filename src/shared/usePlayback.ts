import { useEffect, useRef, useState } from 'react'
import type { Clip } from '../core/speech/guides'
import { readAloud } from '../core/speech/speech'

interface PlaybackHandle {
  audio: HTMLAudioElement
  url: string
}

function releaseAudio(playback: PlaybackHandle) {
  playback.audio.pause()
  playback.audio.removeAttribute('src')
  playback.audio.load()
  if (playback.url.startsWith('blob:')) URL.revokeObjectURL(playback.url)
}

export function usePlayback(reportError: (message: string) => void) {
  const cancel = useRef<() => void>(undefined)
  const playback = useRef<PlaybackHandle | null>(null)
  const [playing, setPlaying] = useState('')

  function stop() {
    cancel.current?.()
    cancel.current = undefined
    const current = playback.current
    playback.current = null
    if (current) releaseAudio(current)
    setPlaying('')
  }

  function toggle(sound: Clip, level = 100) {
    const wasPlaying = playing === sound.id
    stop()
    reportError('')
    if (wasPlaying) return

    if ('text' in sound) {
      setPlaying(sound.id)
      cancel.current = readAloud(sound.text, level, (msg) => {
        stop()
        if (msg) reportError(msg)
      })
      return
    }
    const url = URL.createObjectURL(sound.blob)
    const audio = new Audio(url)
    audio.volume = level / 100
    const current = { audio, url }
    playback.current = current
    audio.onended = () => {
      if (playback.current === current) stop()
    }
    const failure = () => {
      if (playback.current !== current) return
      stop()
      reportError('이 기기에서 소리를 재생할 수 없어요.')
    }
    audio.onerror = failure
    setPlaying(sound.id)
    void audio.play().catch(failure)
  }

  useEffect(
    () => () => {
      cancel.current?.()
      const current = playback.current
      playback.current = null
      if (current) releaseAudio(current)
    },
    [],
  )

  function volume(level: number) {
    if (playback.current) playback.current.audio.volume = level / 100
  }
  return { playing, stop, toggle, volume }
}
