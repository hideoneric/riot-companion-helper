import {
  GAMES,
  MAX_HELPERS,
  helperImageName,
  helperLabel,
  joinNames,
  type AppSettings,
  type AppState,
  type HelperConfig,
  type LogEntry,
  type UpdateStatus
} from '../../../shared/types'
import type { View } from '../lib/navigation'
import { SHORT_NAMES } from '../lib/session'
import { describeLamp, describeStatus } from '../lib/status'
import type { AppData } from '../lib/use-app-data'
import { useClock } from '../lib/use-clock'
import { AddChoices } from './AddApp'
import { AppIcon, Icon, Roll, Switch } from './controls'

interface Props {
  settings: AppSettings
  state: AppState
  logs: LogEntry[]
  update: UpdateStatus
  updateSettings: AppData['updateSettings']
  onAdd: (path: string) => void
  onOpen: (view: View) => void
}

/** The home page: the on/off switch with what is happening, then the companion apps. */
export function Home({ settings, state, logs, update, updateSettings, onAdd, onOpen }: Props) {
  const now = useClock()
  const lamp = describeLamp(settings, state, logs, now)
  const status = describeStatus(settings, state)
  const empty = settings.helpers.length === 0

  return (
    <div className="page">
      {update.status === 'ready' && (
        <div className="bar" role="status">
          <p>Version {update.version} is ready.</p>
          <button type="button" className="button" onClick={window.api.installUpdate}>
            Restart
          </button>
        </div>
      )}

      <div className={`status tone-${lamp.tone}`} aria-live="polite">
        <div className="status-text">
          <span className="status-title">
            {lamp.tone === 'error' && <Icon name="warning" size={16} />}
            <Roll value={lamp.title} />
          </span>
          <span className="status-detail">
            <Roll value={lamp.tone === 'error' ? status.detail : lamp.detail} />
          </span>
        </div>
        {!empty && (
          <Switch
            checked={settings.monitoringEnabled}
            label="Watch for games"
            onChange={(monitoringEnabled) => updateSettings({ monitoringEnabled })}
          />
        )}
      </div>

      {empty ? (
        <section className="section" aria-labelledby="add-heading">
          <div className="section-head">
            <h2 id="add-heading">Add a companion app</h2>
          </div>
          <AddChoices settings={settings} onAdd={onAdd} />
        </section>
      ) : (
        <section className="section" aria-labelledby="apps-heading">
          <div className="section-head">
            <h2 id="apps-heading">Companion apps</h2>
            {settings.helpers.length < MAX_HELPERS && (
              <button
                type="button"
                className="button is-small"
                title="Add an app (Ctrl+N)"
                onClick={() => onOpen({ kind: 'add' })}
              >
                Add
              </button>
            )}
          </div>
          <ul className="cards">
            {settings.helpers.map((helper) => (
              <li key={helper.id}>
                <AppCard
                  helper={helper}
                  open={state.helpersRunning[helper.id] ?? false}
                  onClick={() => onOpen({ kind: 'helper', id: helper.id })}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** One app: its icon and name, the games it opens with, and "Open" while it runs. */
function AppCard({
  helper,
  open,
  onClick
}: {
  helper: HelperConfig
  open: boolean
  onClick: () => void
}) {
  const label = helperLabel(helper)
  const games = GAMES.filter((game) => helper.gameBindings[game.id])
  const detectable = helperImageName(helper) !== ''
  const detail = !helper.enabled
    ? 'Off'
    : games.length === 0
      ? 'No games'
      : `Opens with ${joinNames(games.map((game) => SHORT_NAMES[game.id]))}`
  return (
    <button
      type="button"
      className={`card app-card${helper.enabled ? '' : ' is-off'}`}
      onClick={onClick}
    >
      <AppIcon helper={helper} size={28} />
      <span className="row-text">
        <span className="row-title">{label}</span>
        <span className="row-description">{detail}</span>
      </span>
      {helper.enabled && !detectable ? (
        <span className="card-state is-warning" title="Needs a process name">
          <Icon name="warning" size={16} />
        </span>
      ) : helper.enabled && open ? (
        <span className="card-state is-open">Open</span>
      ) : null}
      <Icon name="chevron" size={16} />
    </button>
  )
}
