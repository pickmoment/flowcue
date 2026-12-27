import { Component, Suspense, type ReactNode } from 'react'
import { Modal } from './ui'

type Props = { children: ReactNode; close?: () => void }

// Keep the current page, player or editor alive while a child loads.
export class Deferred extends Component<Props> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    const { children, close } = this.props
    const message = this.state.failed ? (
      <div className="pad stack" role="alert">
        <p>화면을 열지 못했어요. 연결을 확인하고 작업을 저장한 뒤 새로고침해 주세요.</p>
        <button className="btn" onClick={() => location.reload()}>
          새로고침
        </button>
      </div>
    ) : (
      <p className="pad" role="status">
        불러오는 중…
      </p>
    )
    const fallback = close ? (
      <Modal title="Flowcue" onClose={close}>
        {message}
      </Modal>
    ) : (
      message
    )
    return this.state.failed ? fallback : <Suspense fallback={fallback}>{children}</Suspense>
  }
}
