import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Check, Download, FileAudio, HardDrive, Upload } from 'lucide-react'
import { exportLibrary, mergeBackup, readBackup } from '../../core/storage/backup'
import { download, errorText } from '../../shared/fileUtils'
import type { DataProps } from '../../shared/ui'
import '../../shared/soundControls.css'
import './backup.css'

interface StorageStatus {
  usage?: number
  quota?: number
  persistent?: boolean
}

function formatBytes(bytes: number): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte']
  const magnitude = bytes > 0 ? Math.min(units.length - 1, Math.floor(Math.log10(bytes) / 3)) : 0
  return new Intl.NumberFormat('ko-KR', {
    maximumFractionDigits: 1,
    style: 'unit',
    unit: units[magnitude],
  }).format(bytes / 1000 ** magnitude)
}

export function Backup({ lib, update, notify }: DataProps) {
  const [status, setStatus] = useState<StorageStatus>({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const storage = navigator.storage
  const audioBytes = lib.sounds.reduce((bytes, sound) => bytes + sound.blob.size, 0)

  useEffect(() => {
    let active = true
    void Promise.allSettled([storage?.estimate?.(), storage?.persisted?.()]).then(
      ([estimate, persistent]) => {
        if (!active) return
        setStatus((current) => ({
          ...current,
          ...(estimate.status === 'fulfilled' ? estimate.value : {}),
          ...(persistent.status === 'fulfilled' ? { persistent: persistent.value } : {}),
        }))
      },
    )
    return () => {
      active = false
    }
  }, [storage, audioBytes, lib.routines.length, lib.history.length])

  async function requestPersistence() {
    setError('')
    setBusy('저장 보호를 요청하고 있어요.')
    try {
      const persistent = await storage.persist()
      setStatus((current) => ({ ...current, persistent }))
      notify(persistent ? '이 기기의 저장 보호를 켰어요.' : '브라우저에서 저장 보호를 허용하지 않았어요.')
    } catch {
      setError('저장 보호 상태를 바꾸지 못했어요.')
    } finally {
      setBusy('')
    }
  }

  async function downloadBackup() {
    setError('')
    setBusy('백업 파일을 만들고 있어요.')
    try {
      const blob = await exportLibrary(lib)
      download(blob, `flowcue-backup-${new Date().toISOString().slice(0, 10)}.json`)
      notify('백업 파일을 다운로드했어요.')
    } catch {
      setError('백업을 내보내지 못했어요. 다시 시도해 주세요.')
    } finally {
      setBusy('')
    }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || busy) return
    setError('')
    setBusy('백업과 소리 파일을 확인하고 있어요.')
    try {
      const imported = await readBackup(file)
      update((previous) => mergeBackup(previous, imported))
      notify(
        `루틴 ${imported.routines.length}개, 멜로디 ${imported.melodies?.length ?? 0}개, 소리 ${imported.sounds.length}개, 기록 ${imported.history.length}개를 가져왔어요.`,
      )
    } catch (reason) {
      setError(errorText(reason, '백업을 가져오지 못했어요.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="sounds-backup" aria-label="저장 공간과 백업">
      <div className="sounds-backup-section">
        <div className="sounds-backup-title">
          <HardDrive size={19} />
          <h3>기기 저장 공간</h3>
        </div>
        <p>
          {typeof status.usage === 'number' && typeof status.quota === 'number'
            ? `사용 중 ${formatBytes(status.usage)} / 최대 ${formatBytes(status.quota)}`
            : `저장된 소리 ${formatBytes(audioBytes)}`}
        </p>
        <p>
          {status.persistent === true
            ? '저장 보호가 켜져 있어요.'
            : status.persistent === false
              ? '저장 보호가 꺼져 있어요.'
              : '이 브라우저의 저장 보호 상태를 확인할 수 없어요.'}
        </p>
        {typeof storage?.persist === 'function' && status.persistent !== true && (
          <button
            type="button"
            className="btn"
            disabled={Boolean(busy)}
            onClick={() => void requestPersistence()}
          >
            <Check size={16} /> 저장 보호 요청
          </button>
        )}
      </div>
      <div className="sounds-backup-section">
        <div className="sounds-backup-title">
          <FileAudio size={19} />
          <h3>백업</h3>
        </div>
        <p>
          백업 파일에는 루틴, 기록, 멜로디와 녹음·음악 원본이 들어 있어요. 브라우저 데이터를 지우기 전에
          백업을 내려받으세요.
        </p>
        <p>가져온 항목은 기존 자료에 추가돼요.</p>
        <div className="sounds-actions">
          <button
            type="button"
            className="btn primary"
            disabled={Boolean(busy)}
            onClick={() => void downloadBackup()}
          >
            <Download size={17} /> 백업 내보내기
          </button>
          <button
            type="button"
            className="btn"
            disabled={Boolean(busy)}
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={17} /> 백업 가져오기
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => void importBackup(event)}
          />
        </div>
      </div>
      {busy && (
        <p className="sounds-message" role="status">
          {busy}
        </p>
      )}
      {error && (
        <p className="sounds-message sounds-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
