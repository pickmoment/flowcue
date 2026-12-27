import { useEffect, useState } from 'react'

const readTheme = () => {
  try {
    return localStorage.getItem('fc-theme') || 'light'
  } catch {
    return 'light'
  }
}
export function useTheme() {
  const [theme, setTheme] = useState(readTheme)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('fc-theme', theme)
    } catch {}
  }, [theme])
  return { theme, setTheme }
}
