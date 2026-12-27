import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import type { Sound } from '../../core/types'
import { audioDuration, newId } from '../../core/storage/soundFiles'
import { errorText } from '../../shared/fileUtils'
import { typesByExtension } from './audioFiles'

function localTimestamp(): string {
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date())
}

function recorderMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return '마이크 권한을 허용하거나 소리 파일을 가져와 주세요.'
  }
  if (name === 'NotFoundError') return '연결된 마이크가 없어요. 소리 파일을 가져올 수 있어요.'
  return '마이크를 시작할 수 없어요. 다시 시도하거나 소리 파일을 가져와 주세요.'
}

function stopTracks(stream?: MediaStream) {
  stream?.getTracks().forEach((track) => track.stop())
}
type CaptureState = 'idle' | 'requesting' | 'recording' | 'checking'

interface LiveRecording {
  recorder: MediaRecorder
  stream: MediaStream
}

export function useRecorder(beforeCapture: () => void, setMessage: (message: string) => void) {
  const [capture, setCapture] = useState<CaptureState>('idle')
  const [draft, setDraft] = useState<Sound | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const live = useRef<LiveRecording | null>(null)
  const mounted = useRef(false)
  const recordingStarted = useRef(0)
  const busy = capture !== 'idle'
  const canRecord =
    typeof navigator.mediaDevices?.getUserMedia === 'function' && typeof window.MediaRecorder === 'function'

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const current = live.current
      live.current = null
      if (!current) return
      current.recorder.onstop = null
      current.recorder.onerror = null
      if (current.recorder.state !== 'inactive') current.recorder.stop()
      stopTracks(current.stream)
    }
  }, [])

  useEffect(() => {
    if (capture !== 'recording') return
    const timer = window.setInterval(
      () => setElapsed((performance.now() - recordingStarted.current) / 1000),
      250,
    )
    return () => window.clearInterval(timer)
  }, [capture])

  async function prepareDraft(blob: Blob, name: string) {
    try {
      const seconds = await audioDuration(blob)
      if (mounted.current) setDraft({ id: newId(), name, blob, seconds })
    } catch (error) {
      if (mounted.current) setMessage(errorText(error, '소리 파일을 읽지 못했어요.'))
    } finally {
      if (mounted.current) setCapture('idle')
    }
  }

  async function startRecording() {
    if (busy || draft) return
    setMessage('')
    if (!canRecord) {
      setMessage('이 브라우저에서는 직접 녹음할 수 없어요. 소리 파일을 가져와 주세요.')
      return
    }
    beforeCapture()
    setCapture('requesting')
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) {
        stopTracks(stream)
        return
      }
      const formats = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
      const mimeType = formats.find((format) => MediaRecorder.isTypeSupported?.(format))
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      const chunks: Blob[] = []
      const recording = { recorder, stream }
      live.current = recording
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data)
      }
      recorder.onerror = () => {
        if (live.current !== recording) return
        stopTracks(recording.stream)
        live.current = null
        setCapture('idle')
        setMessage('녹음이 멈췄어요. 마이크 연결을 확인하고 다시 시도해 주세요.')
      }
      recorder.onstop = () => {
        stopTracks(recording.stream)
        if (!mounted.current || live.current !== recording) return
        live.current = null
        setCapture('checking')
        const blob = new Blob(chunks, { type: chunks[0]?.type || recorder.mimeType })
        void prepareDraft(blob, `녹음 · ${localTimestamp()}`)
      }
      recorder.start()
      recordingStarted.current = performance.now()
      setElapsed(0)
      setCapture('recording')
    } catch (error) {
      stopTracks(stream)
      live.current = null
      if (mounted.current) {
        setCapture('idle')
        setMessage(recorderMessage(error))
      }
    }
  }

  function stopRecording() {
    const current = live.current
    if (!current || current.recorder.state === 'inactive') return
    setCapture('checking')
    current.recorder.stop()
    stopTracks(current.stream)
  }

  function importSound(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || busy || draft) return
    setMessage('')
    beforeCapture()
    setCapture('checking')
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    const mime = file.type.startsWith('audio/') ? file.type : (typesByExtension[extension] ?? '')
    const blob = mime === file.type ? file : new Blob([file], { type: mime })
    const name = file.name.replace(/\.[^.]+$/, '').trim() || '가져온 소리'
    void prepareDraft(blob, name)
  }

  return { capture, draft, setDraft, elapsed, busy, importSound, startRecording, stopRecording }
}
