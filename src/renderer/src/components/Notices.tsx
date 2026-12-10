import { useEffect } from 'react'
import type { HelperConfig } from '../../../shared/types'
import { Icon } from './controls'

export interface Removed {
  helper: HelperConfig
  index: number
  /** Changes on every removal, so the undo timer restarts. */
  key: number
}

const UNDO_MS = 8000

/** Messages in the title bar strip: a failed save, and undo after removing an app. */
export function Notices({
  saveError,
  onDismissError,
  removed,
  removedLabel,
  onUndo,
  onForget
}: {
  saveError: string | null
  onDismissError: () => void
  removed: Removed | null
  removedLabel: string
  onUndo: () => void
  onForget: () => void
}) {
  const removedKey = removed?.key
  useEffect(() => {
    if (removedKey === undefined) return
    const timer = window.setTimeout(onForget, UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [removedKey, onForget])

  return (
    <div className="notices">
      {saveError && (
        <div className="notice is-error" role="alert">
          <Icon name="warning" size={15} />
          <p title={saveError}>Couldn&apos;t save your change. {saveError}</p>
          <button type="button" className="link-button" onClick={onDismissError}>
            Dismiss
          </button>
        </div>
      )}
      {removed && (
        <div key={removed.key} className="notice" role="status">
          <p>Removed {removedLabel}</p>
          <button type="button" className="link-button" title="Undo (Ctrl+Z)" onClick={onUndo}>
            Undo
          </button>
          <span className="notice-timer" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
