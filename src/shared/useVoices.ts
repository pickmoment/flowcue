import { useState, useEffect } from 'react'
import { localVoices } from '../core/speech/speech'

export function useVoices() {
  const [voices, set] = useState(localVoices)
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return
    const refresh = () => set(localVoices())
    refresh()
    speechSynthesis.addEventListener('voiceschanged', refresh)
    return () => speechSynthesis.removeEventListener('voiceschanged', refresh)
  }, [])
  return voices
}
