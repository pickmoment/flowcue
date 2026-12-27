import { lazy, type ComponentProps } from 'react'
import { Deferred } from '../../shared/Deferred'

const Recordings = lazy(() => import('./Recordings'))
export function RecordingPicker(props: ComponentProps<typeof Recordings>) {
  return (
    <Deferred>
      <Recordings {...props} />
    </Deferred>
  )
}
