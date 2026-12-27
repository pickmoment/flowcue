import { useEffect, useState } from 'react'

const key = 'flowcue.screen'
export const delays = [5, 15, 30, 60]
const defaults = { wake: true, black: true, delay: 15 }

function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      wake: saved.wake !== false,
      black: saved.black !== false,
      delay: delays.includes(saved.delay) ? Number(saved.delay) : defaults.delay,
    }
  } catch {
    return defaults
  }
}

export function useScreenSettings() {
  const [settings, setSettings] = useState(readSettings)
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(settings))
    } catch {
      // The current tab can still use the settings when storage is blocked.
    }
  }, [settings])
  return {
    ...settings,
    change: (patch: Partial<typeof defaults>) => setSettings((s) => ({ ...s, ...patch })),
  }
}

export type ScreenSettings = ReturnType<typeof useScreenSettings>
