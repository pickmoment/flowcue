import { createContext, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Library } from '../core/types'

export interface DataProps {
  lib: Library
  update: (fn: (prev: Library) => Library) => void
  notify: (s: string) => void
}
export const DataContext = createContext<DataProps | null>(null)
export function Modal({
  title,
  onClose,
  children,
  kind = '',
  toast,
}: {
  title: string
  onClose?: () => void
  children: ReactNode
  kind?: string
  toast?: string
}) {
  const el = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = el.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={el}
      className={'modal ' + kind}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClose?.()
      }}
      onClick={(e) => {
        if (e.target === el.current && onClose) {
          const rect = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            onClose()
        }
      }}
    >
      {onClose && (
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="닫기" onClick={onClose}>
            <X />
          </button>
        </header>
      )}
      {children}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </dialog>
  )
}
