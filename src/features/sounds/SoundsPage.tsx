import { useState } from 'react'
import { AudioLines, Mic } from 'lucide-react'
import type { Routine } from '../../core/types'
import { AmbienceLibrary } from '../ambience/AmbienceControls'
import { soundscapes } from '../../core/audio/ambience'

import type { DataProps } from '../../shared/ui'
import Recordings from '../recordings/Recordings'

type Props = DataProps & { create: (r: Routine) => void; blocked: boolean; showAmbience: boolean }
export default function SoundsPage({ create, blocked, showAmbience, ...data }: Props) {
  const [busy, setBusy] = useState(false)
  const background = showAmbience && !busy
  return (
    <>
      <div className="amb-tabs" role="group" aria-label="소리 종류">
        <button className="pill" aria-pressed={!background} onClick={() => (location.hash = '/sounds')}>
          <Mic size={16} />
          녹음·파일
        </button>
        <button
          className="pill"
          aria-pressed={background}
          disabled={busy}
          onClick={() => (location.hash = '/sounds/ambient')}
        >
          <AudioLines size={16} />
          배경음 {Object.keys(soundscapes).length}종
        </button>
      </div>

      {background ? (
        <AmbienceLibrary create={create} blocked={blocked} />
      ) : (
        <Recordings {...data} onBusy={setBusy} />
      )}
    </>
  )
}
