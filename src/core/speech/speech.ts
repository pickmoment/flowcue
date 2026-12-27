export const noVoice = '기기에 한국어 TTS가 없어요. 내 목소리로 녹음하거나 화면 안내를 이용하세요.'
export function localVoices() {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return []
  return speechSynthesis.getVoices().filter((v) => v.localService && /^ko([-_]|$)/i.test(v.lang))
}
const key = 'fc-speech'
function defaults() {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      voice: typeof d.voice === 'string' ? d.voice : '',
      rate: d.rate >= 0.6 && d.rate <= 1.4 ? Number(d.rate) : 0.9,
      pitch: d.pitch >= 0.6 && d.pitch <= 1.4 ? Number(d.pitch) : 1,
    }
  } catch {
    return { voice: '', rate: 0.9, pitch: 1 }
  }
}
export let speechOptions = defaults()
export function saveSpeech(settings: typeof speechOptions) {
  speechOptions = settings
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch {}
}
export function readAloud(text: string, level: number, end: (message?: string) => void) {
  let active = true
  let utterance: SpeechSynthesisUtterance | undefined
  let timer: number
  function release() {
    active = false
    clearTimeout(timer)
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.removeEventListener('voiceschanged', start)
  }
  function finish(message?: string) {
    if (!active) return
    release()
    end(message)
  }
  function start() {
    if (!active || utterance) return
    const voices = localVoices()
    const voice =
      voices.find((v) => v.voiceURI === speechOptions.voice) ??
      voices.find((v) => /natural|premium|enhanced|고급/i.test(v.name)) ??
      voices[0]
    if (!voice) return
    clearTimeout(timer)
    try {
      const u = (utterance = new SpeechSynthesisUtterance(text))
      u.voice = voice
      u.lang = voice.lang
      u.rate = speechOptions.rate
      u.pitch = speechOptions.pitch
      u.volume = level / 100
      u.onend = () => finish()
      u.onerror = () => finish('기기에서 안내를 읽지 못했어요. 내 목소리를 녹음해 보세요.')
      speechSynthesis.speak(u)
    } catch {
      queueMicrotask(() => finish(noVoice))
    }
  }
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener('voiceschanged', start)
  timer = window.setTimeout(() => finish(noVoice), 850)
  start()
  return () => {
    if (!active) return
    release()
    if (utterance) speechSynthesis.cancel()
  }
}
