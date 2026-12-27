import { useEffect, useState } from 'react'

const route = () => location.hash.replace(/^#\/?/, '')
export function useRoute() {
  const [path, setPage] = useState(route)
  const page = path.split('/')[0]
  useEffect(() => {
    const change = () => {
      setPage(route())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  return { path, page }
}
