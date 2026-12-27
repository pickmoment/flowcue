import { useEffect, useRef, useState } from 'react'
import { loadLibrary, commitChange } from '../core/storage/database'
import type { Library } from '../core/types'

export function useLibrary(paused: boolean) {
  const [lib, setLib] = useState<Library>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    loadLibrary()
      .then(setLib)
      .catch(() =>
        setError('기기 저장소를 열지 못했어요. 브라우저의 사이트 데이터 권한을 확인한 뒤 새로고침해 주세요.'),
      )
  }, [])
  const revision = useRef(0)
  useEffect(() => {
    if (paused || error) return
    function refresh() {
      const id = revision.current
      loadLibrary()
        .then((latest) => {
          if (id === revision.current) setLib(latest)
        })
        .catch(() => {})
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [paused, error])
  function update(f: (l: Library) => Library) {
    const id = ++revision.current
    setSaving(true)
    setLib((prev) => f(prev!))
    commitChange(f)
      .then((latest) => {
        if (id === revision.current) {
          setSaving(false)
          setError('')
          setLib(latest)
        }
      })
      .catch(() => {
        if (id === revision.current) {
          setSaving(false)
          setError('저장하지 못했어요. 설정에서 백업한 뒤 기기의 여유 공간을 확인해 주세요.')
        }
      })
  }

  return { lib, update, error, saving }
}
