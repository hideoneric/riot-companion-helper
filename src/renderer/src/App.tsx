import { useCallback, useEffect, useRef, useState } from 'react'
import { MAX_HELPERS, helperLabel, type HelperConfig } from '../../shared/types'
import { ActivityLog } from './components/ActivityLog'
import { AddApp } from './components/AddApp'
import { Icon } from './components/controls'
import { HelperPanel } from './components/HelperPanel'
import { Home } from './components/Home'
import { Notices, type Removed } from './components/Notices'
import { SettingsPanel } from './components/SettingsPanel'
import { isTyping, parentView, resolveView, viewKey, type View } from './lib/navigation'
import { useAppData } from './lib/use-app-data'

export default function App() {
  const data = useAppData()
  const { settings, state } = data
  const [chosen, setChosen] = useState<View>({ kind: 'now' })
  const [removed, setRemoved] = useState<Removed | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  const view = settings ? resolveView(chosen, settings) : chosen
  const parent = parentView(view)
  const helper =
    view.kind === 'helper' ? settings?.helpers.find((h) => h.id === view.id) : undefined
  const title =
    view.kind === 'now'
      ? 'Riot Companion Helper'
      : view.kind === 'add'
        ? 'Add app'
        : view.kind === 'helper'
          ? helper
            ? helperLabel(helper)
            : ''
          : view.kind === 'activity'
            ? 'Activity'
            : 'Settings'

  // After moving to another page, keyboard focus starts at its title, like a new window would.
  const key = viewKey(view)
  const firstView = useRef(true)
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false
      return
    }
    titleRef.current?.focus()
  }, [key])

  const add = useCallback(
    (path: string) => {
      const id = data.addHelper(path)
      setChosen({ kind: 'helper', id })
    },
    [data]
  )

  const remove = useCallback(
    (helper: HelperConfig) => {
      const index = data.settings?.helpers.findIndex((h) => h.id === helper.id) ?? -1
      if (index < 0) return
      data.removeHelper(helper.id)
      setRemoved({ helper, index, key: Date.now() })
      setChosen({ kind: 'now' })
    },
    [data]
  )

  const forgetRemoved = useCallback(() => setRemoved(null), [])

  const undoRemove = useCallback(() => {
    if (!removed) return
    data.restoreHelper(removed.helper, removed.index)
    setRemoved(null)
    setChosen({ kind: 'helper', id: removed.helper.id })
  }, [data, removed])

  // Global shortcuts. Text fields keep their own keys.
  const latest = useRef({ data, view, remove, undoRemove })
  useEffect(() => {
    latest.current = { data, view, remove, undoRemove }
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const { data, view, remove, undoRemove } = latest.current
      const settings = data.settings
      if (!settings || event.defaultPrevented || isTyping(event.target)) return
      const ctrl = event.ctrlKey && !event.altKey && !event.metaKey
      const key = event.key.toLowerCase()
      const up = parentView(view)
      let handled = true

      if (ctrl && key === 'n' && settings.helpers.length < MAX_HELPERS) setChosen({ kind: 'add' })
      else if (ctrl && key === ',') setChosen({ kind: 'settings' })
      else if (ctrl && key === 'p' && settings.helpers.length > 0) {
        data.updateSettings({ monitoringEnabled: !settings.monitoringEnabled })
      } else if (ctrl && key === 'z') undoRemove()
      else if (key === 'delete' && !ctrl && view.kind === 'helper') {
        const helper = settings.helpers.find((h) => h.id === view.id)
        if (helper) remove(helper)
      } else if ((key === 'escape' || (event.altKey && key === 'arrowleft')) && up) setChosen(up)
      else handled = false

      if (handled) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app">
      <header className="titlebar">
        {parent && (
          <button
            type="button"
            className="title-button"
            aria-label="Back"
            title="Back (Esc)"
            onClick={() => setChosen(parent)}
          >
            <Icon name="back" />
          </button>
        )}
        <h1
          ref={titleRef}
          id="pane-title"
          className={`title${parent ? '' : ' is-home'}`}
          tabIndex={-1}
        >
          {title}
        </h1>
        <div className="title-buttons">
          {view.kind === 'now' && (
            <button
              type="button"
              className="title-button"
              aria-label="Settings"
              title="Settings (Ctrl+,)"
              onClick={() => setChosen({ kind: 'settings' })}
            >
              <Icon name="settings" />
            </button>
          )}
          <button
            type="button"
            className="title-button"
            aria-label="Minimize"
            title="Minimize"
            onClick={window.api.minimize}
          >
            <Icon name="minimize" />
          </button>
          <button
            type="button"
            className="title-button is-close"
            aria-label="Close to tray"
            title="Close to tray. The app keeps running."
            onClick={window.api.hide}
          >
            <Icon name="close" />
          </button>
        </div>
      </header>

      <main className="content" aria-labelledby="pane-title">
        <Notices
          saveError={data.saveError}
          onDismissError={data.dismissSaveError}
          removed={removed}
          removedLabel={removed ? helperLabel(removed.helper) : ''}
          onUndo={undoRemove}
          onForget={forgetRemoved}
        />
        {settings && state && (
          <div key={key} className="view">
            {view.kind === 'now' && (
              <Home
                settings={settings}
                state={state}
                logs={data.logs}
                update={data.update}
                updateSettings={data.updateSettings}
                onAdd={add}
                onOpen={setChosen}
              />
            )}
            {view.kind === 'add' && <AddApp settings={settings} onAdd={add} />}
            {view.kind === 'helper' && helper && (
              <HelperPanel
                key={helper.id}
                helper={helper}
                settings={settings}
                state={state}
                logs={data.logs}
                onChange={(patch) => data.updateHelper(helper.id, patch)}
                onRemove={() => remove(helper)}
              />
            )}
            {view.kind === 'activity' && <ActivityLog logs={data.logs} />}
            {view.kind === 'settings' && (
              <SettingsPanel
                settings={settings}
                update={data.update}
                version={data.version}
                updateSettings={data.updateSettings}
                onOpen={setChosen}
              />
            )}
          </div>
        )}
      </main>
    </div>
  )
}
