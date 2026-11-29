import { useState, type CSSProperties } from 'react'
import {
  MAX_HELPERS,
  POLLING_INTERVALS,
  helperImageName,
  helperLabel,
  type AppSettings,
  type AppState,
  type UpdateStatus
} from '../../../shared/types'
import { helperSummary, updateText } from '../lib/display'
import type { AppData } from '../lib/use-app-data'
import type { SheetSpec } from '../lib/use-sheets'
import { Icon, Row, Section, Switch } from './controls'

type Props = Pick<AppData, 'update' | 'version' | 'updateSettings' | 'addHelper'> & {
  settings: AppSettings
  state: AppState
  onOpen: (spec: SheetSpec) => void
}

export function SettingsPanel({
  settings,
  state,
  update,
  version,
  updateSettings,
  addHelper,
  onOpen
}: Props) {
  const add = async (): Promise<void> => {
    const path = await window.api.pickApp()
    if (path) addHelper(path)
  }
  const full = settings.helpers.length >= MAX_HELPERS

  return (
    <>
      <Section
        id="apps-heading"
        title="Companion apps"
        aside={
          <span className="section-aside">
            {settings.helpers.length} of {MAX_HELPERS}
          </span>
        }
      >
        <div className="group">
          {settings.helpers.length === 0 && (
            <p className="group-empty">No companion apps yet. Add the app you want with games.</p>
          )}
          <ul className="app-list">
            {settings.helpers.map((helper, index) => {
              const label = helperLabel(helper)
              const open = state.helpersRunning[helper.id] ?? false
              const detectable = helperImageName(helper) !== ''
              return (
                <li key={helper.id} style={{ '--i': index } as CSSProperties}>
                  <button
                    type="button"
                    className={`app-row${helper.enabled ? '' : ' is-off'}`}
                    onClick={() => onOpen({ kind: 'helper', id: helper.id })}
                  >
                    <span className="avatar" aria-hidden="true">
                      {label.charAt(0)}
                    </span>
                    <span className="app-text">
                      <span className="app-name">{label}</span>
                      <span className={`app-sub${detectable ? '' : ' is-warning'}`}>
                        {!detectable && <Icon name="warning" size={13} />}
                        {detectable ? helperSummary(helper) : 'Needs a process name'}
                      </span>
                    </span>
                    <span className={`state-tag${open ? ' is-open' : ''}`}>
                      {open ? 'Open' : 'Closed'}
                    </span>
                    <Icon name="chevron" />
                  </button>
                </li>
              )
            })}
          </ul>
          <button
            type="button"
            className="add-row"
            disabled={full}
            title={full ? `You can add up to ${MAX_HELPERS} apps.` : undefined}
            onClick={() => void add()}
          >
            <span className="avatar avatar-add" aria-hidden="true">
              <Icon name="plus" />
            </span>
            {full ? `You've added the most apps (${MAX_HELPERS})` : 'Add companion app'}
          </button>
        </div>
      </Section>

      <Section id="general-heading" title="General">
        <div className="group">
          <Row
            title={<label htmlFor="interval">Check for games every</label>}
            description="Shorter means apps react faster."
          >
            <select
              id="interval"
              className="select"
              value={settings.pollingInterval}
              onChange={(event) => updateSettings({ pollingInterval: Number(event.target.value) })}
            >
              {POLLING_INTERVALS.map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds === 1 ? '1 second' : `${seconds} seconds`}
                </option>
              ))}
            </select>
          </Row>
          <Row title="Start with Windows" titleId="launch-label">
            <Switch
              checked={settings.launchWithWindows}
              labelledBy="launch-label"
              onChange={(launchWithWindows) => updateSettings({ launchWithWindows })}
            />
          </Row>
          <Row
            title="Start hidden in the tray"
            titleId="hidden-label"
            description="The window stays closed when the app starts."
          >
            <Switch
              checked={settings.startMinimized}
              labelledBy="hidden-label"
              onChange={(startMinimized) => updateSettings({ startMinimized })}
            />
          </Row>
        </div>
      </Section>

      <Section id="updates-heading" title="Updates">
        <div className="group">
          <UpdateRow version={version} update={update} />
        </div>
      </Section>
    </>
  )
}

function UpdateRow({ version, update }: { version: string; update: UpdateStatus }) {
  const [requested, setRequested] = useState(false)
  const busy = update.status === 'checking' || update.status === 'downloading'

  return (
    <Row title={`Version ${version}`} description={updateText(update, requested)}>
      {update.status === 'ready' ? (
        <button type="button" className="button is-primary" onClick={window.api.installUpdate}>
          Restart to update
        </button>
      ) : (
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => {
            setRequested(true)
            void window.api.checkForUpdates()
          }}
        >
          <Icon name="refresh" />
          Check for updates
        </button>
      )}
    </Row>
  )
}
