import { useEffect, useState } from 'react'
import type { AppSettings } from '../../../shared/types'

/** The add page: Blitz if it's installed, or any program you pick. */
export function AddApp({
  settings,
  onAdd
}: {
  settings: AppSettings
  onAdd: (path: string) => void
}) {
  return (
    <div className="page">
      <p className="intro">
        It opens when one of its games starts and closes when you stop playing.
      </p>
      <AddChoices settings={settings} onAdd={onAdd} autoFocus />
    </div>
  )
}

/** The two ways to add an app. Also shown on Now before any app exists. */
export function AddChoices({
  settings,
  onAdd,
  autoFocus
}: {
  settings: AppSettings
  onAdd: (path: string) => void
  autoFocus?: boolean
}) {
  // undefined while looking, null when Blitz isn't installed in the usual place.
  const [blitzPath, setBlitzPath] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    window.api
      .findBlitz()
      .then(setBlitzPath)
      .catch(() => setBlitzPath(null))
  }, [])

  const choose = async (): Promise<void> => {
    const path = await window.api.pickApp()
    if (path) onAdd(path)
  }

  if (blitzPath === undefined) return <div className="group choices" aria-busy="true" />

  const blitzAdded =
    !!blitzPath && settings.helpers.some((h) => h.path.toLowerCase() === blitzPath.toLowerCase())
  const offerBlitz = !!blitzPath && !blitzAdded

  return (
    <div className="group choices">
      {offerBlitz && (
        <button
          type="button"
          className="row is-link choice"
          autoFocus={autoFocus}
          onClick={() => onAdd(blitzPath)}
        >
          <span className="row-text">
            <span className="row-title" title={blitzPath}>
              Blitz
            </span>
            <span className="row-description">Found on this PC</span>
          </span>
          <span className="button is-fake">Add</span>
        </button>
      )}
      <button
        type="button"
        className="row is-link choice"
        autoFocus={autoFocus && !offerBlitz}
        onClick={() => void choose()}
      >
        <span className="row-text">
          <span className="row-title">{offerBlitz ? 'Another program' : 'A program'}</span>
          <span className="row-description">An .exe file or a shortcut</span>
        </span>
        <span className="button is-fake">Browse</span>
      </button>
    </div>
  )
}
