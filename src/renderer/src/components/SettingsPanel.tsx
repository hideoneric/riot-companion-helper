import { useState } from 'react'
import {
  GAMES,
  POLLING_INTERVALS,
  type AppSettings,
  type UpdateStatus
} from '../../../shared/types'
import { updateText } from '../lib/display'
import type { View } from '../lib/navigation'
import type { AppData } from '../lib/use-app-data'
import { LinkRow, Row, Section, Switch } from './controls'

type Props = Pick<AppData, 'update' | 'version' | 'updateSettings'> & {
  settings: AppSettings
  onOpen: (view: View) => void
}

export function SettingsPanel({ settings, update, version, updateSettings, onOpen }: Props) {
  return (
    <div className="page">
      <Section id="games-heading" title="Detect these games">
        <div className="group">
          {GAMES.map((game) => (
            <Row key={game.id} title={game.name} titleId={`game-${game.id}`}>
              <Switch
                checked={settings[game.enabledKey]}
                labelledBy={`game-${game.id}`}
                onChange={(value) => updateSettings({ [game.enabledKey]: value })}
              />
            </Row>
          ))}
          <Row title="Check every" titleId="interval-label">
            <div className="segmented" role="radiogroup" aria-labelledby="interval-label">
              {POLLING_INTERVALS.map((seconds) => (
                <label key={seconds} className="segment">
                  <input
                    type="radio"
                    name="interval"
                    value={seconds}
                    checked={settings.pollingInterval === seconds}
                    onChange={() => updateSettings({ pollingInterval: seconds })}
                  />
                  <span>{seconds} s</span>
                </label>
              ))}
            </div>
          </Row>
        </div>
      </Section>

      <Section id="startup-heading" title="Startup">
        <div className="group">
          <Row title="Start with Windows" titleId="launch-label">
            <Switch
              checked={settings.launchWithWindows}
              labelledBy="launch-label"
              onChange={(launchWithWindows) => updateSettings({ launchWithWindows })}
            />
          </Row>
          <Row title="Start hidden in the tray" titleId="hidden-label">
            <Switch
              checked={settings.startMinimized}
              labelledBy="hidden-label"
              onChange={(startMinimized) => updateSettings({ startMinimized })}
            />
          </Row>
        </div>
      </Section>

      <Section id="about-heading" title="About">
        <div className="group">
          <UpdateRow version={version} update={update} />
          <LinkRow
            title="Activity"
            description="What opened and closed, and when"
            onClick={() => onOpen({ kind: 'activity' })}
          />
        </div>
      </Section>
    </div>
  )
}

function UpdateRow({ version, update }: { version: string; update: UpdateStatus }) {
  const [requested, setRequested] = useState(false)
  const downloading = update.status === 'downloading'

  return (
    <div className="row update-row">
      <div className="row-text">
        <div className="row-title">Riot Companion Helper {version}</div>
        <div className="row-description" aria-live="polite">
          {updateText(update, requested)}
        </div>
        {/* While it downloads there is nothing to press, so the bar takes the button's place. */}
        {downloading && (
          <span className="progress" aria-hidden="true">
            <span style={{ width: `${update.progress}%` }} />
          </span>
        )}
      </div>
      {!downloading && (
        <div className="row-control">
          {update.status === 'ready' ? (
            <button type="button" className="button is-primary" onClick={window.api.installUpdate}>
              Restart to update
            </button>
          ) : (
            <button
              type="button"
              className="button"
              disabled={update.status === 'checking'}
              onClick={() => {
                setRequested(true)
                void window.api.checkForUpdates()
              }}
            >
              Check now
            </button>
          )}
        </div>
      )}
    </div>
  )
}
