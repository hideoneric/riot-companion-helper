import { useState } from 'react'
import type { UpdateStatus } from '../../../shared/types'
import { Icon } from './controls'

/** Small messages that float above the bottom edge: a failed save and a ready update. */
export function Notices({
  update,
  saveError,
  showUpdate,
  onDismissError
}: {
  update: UpdateStatus
  /** False while a sheet is open; Settings shows the update there instead. */
  showUpdate: boolean
  saveError: string | null
  onDismissError: () => void
}) {
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null)
  const readyVersion = update.status === 'ready' ? update.version : null

  return (
    <div className="notices">
      {saveError && (
        <div className="notice is-error" role="alert">
          <Icon name="warning" size={18} />
          <p>Couldn&apos;t save your change. {saveError}</p>
          <button type="button" className="button-text" onClick={onDismissError}>
            Dismiss
          </button>
        </div>
      )}
      {showUpdate && readyVersion && readyVersion !== dismissedVersion && (
        <div className="notice" role="status">
          <span className="notice-mark" aria-hidden="true" />
          <p>
            Version {readyVersion} is ready.
            <span className="notice-sub"> It installs when no game is running.</span>
          </p>
          <button type="button" className="button is-primary" onClick={window.api.installUpdate}>
            Restart to update
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Hide this message"
            title="Hide"
            onClick={() => setDismissedVersion(readyVersion)}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  )
}
