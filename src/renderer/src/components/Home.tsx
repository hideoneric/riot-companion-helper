import { useEffect, useState, type CSSProperties } from 'react'
import {
  GAMES,
  helperImageName,
  helperLabel,
  type AppSettings,
  type AppState,
  type LogEntry
} from '../../../shared/types'
import { formatTime, LOGOS } from '../lib/display'
import { describeStatus, helpersForGame } from '../lib/status'
import type { AppData } from '../lib/use-app-data'
import type { SheetSpec } from '../lib/use-sheets'
import { Bolt, Icon, Section, Switch } from './controls'

type Props = Pick<AppData, 'logs' | 'updateSettings' | 'addHelper'> & {
  settings: AppSettings
  state: AppState
  behind: boolean
  onOpen: (spec: SheetSpec) => void
}

export function Home({ settings, state, logs, behind, updateSettings, addHelper, onOpen }: Props) {
  const status = describeStatus(settings, state)
  const setup = status.tone === 'setup'

  return (
    <div className={`home${behind ? ' is-behind' : ''}`} inert={behind}>
      <div className="home-scroll">
        <section className={`status tone-${status.tone}`}>
          <div className="status-top">
            <div className="charge" aria-hidden="true">
              <span className="charge-glow" />
              <Bolt className="charge-bolt" />
            </div>
            {!setup && (
              <div className="monitoring">
                <span id="monitoring-label">
                  {settings.monitoringEnabled ? 'Monitoring' : 'Monitoring off'}
                </span>
                <Switch
                  checked={settings.monitoringEnabled}
                  labelledBy="monitoring-label"
                  onChange={(monitoringEnabled) => updateSettings({ monitoringEnabled })}
                />
              </div>
            )}
          </div>
          <div aria-live="polite">
            <h1 key={status.title} className="status-title">
              {status.title}
            </h1>
            <p key={status.detail} className="status-detail">
              {status.detail}
            </p>
          </div>
          {status.tone === 'off' && settings.helpers.every((helper) => !helper.enabled) && (
            <button
              type="button"
              className="button status-action"
              onClick={() => onOpen({ kind: 'settings' })}
            >
              Open settings
            </button>
          )}
        </section>

        {setup ? (
          <SetupChoices onAdd={addHelper} />
        ) : (
          <Section id="games-heading" title="Games">
            <ul className="games">
              {GAMES.map((game, index) => {
                const enabled = settings[game.enabledKey]
                const running = state.gamesRunning[game.id]
                const helpers = helpersForGame(settings, game.id)
                return (
                  <li
                    key={game.id}
                    className={`game${enabled ? '' : ' is-off'}${running ? ' is-running' : ''}`}
                    style={{ '--i': index } as CSSProperties}
                  >
                    <span className="game-logo">
                      <img src={LOGOS[game.id]} alt="" />
                    </span>
                    <div className="game-main">
                      <div className="game-name">
                        {game.name}
                        {running && <span className="live-tag">Running</span>}
                      </div>
                      <div className="game-apps">
                        {!enabled ? (
                          <span className="game-note">Off. Companion apps ignore it.</span>
                        ) : helpers.length === 0 ? (
                          <span className="game-note">No companion app opens with it.</span>
                        ) : (
                          helpers.map((helper) => {
                            const label = helperLabel(helper)
                            const open = state.helpersRunning[helper.id] ?? false
                            const detectable = helperImageName(helper) !== ''
                            return (
                              <button
                                key={helper.id}
                                type="button"
                                className={`chip${open ? ' is-open' : ''}`}
                                aria-label={`${label}, ${open ? 'open' : 'closed'}${detectable ? '' : ', needs a process name'}. Edit`}
                                title={
                                  detectable
                                    ? `${open ? 'Open' : 'Closed'}. Click to edit.`
                                    : 'Needs a process name. Click to fix.'
                                }
                                onClick={() => onOpen({ kind: 'helper', id: helper.id })}
                              >
                                <span className="chip-dot" />
                                {label}
                                {!detectable && <Icon name="warning" size={13} />}
                              </button>
                            )
                          })
                        )}
                      </div>
                    </div>
                    <Switch
                      checked={enabled}
                      label={`Open companion apps with ${game.name}`}
                      onChange={(value) => updateSettings({ [game.enabledKey]: value })}
                    />
                  </li>
                )
              })}
            </ul>
          </Section>
        )}
      </div>

      <footer className="bar">
        <LatestActivity logs={logs} onOpen={() => onOpen({ kind: 'activity' })} />
        <button
          type="button"
          className="bar-button"
          data-focus-fallback
          onClick={() => onOpen({ kind: 'settings' })}
        >
          <Icon name="gear" />
          Settings
        </button>
      </footer>
    </div>
  )
}

function LatestActivity({ logs, onOpen }: { logs: LogEntry[]; onOpen: () => void }) {
  const latest = logs.at(-1)
  return (
    <button
      type="button"
      className={`bar-activity level-${latest?.level ?? 'info'}`}
      aria-label={latest ? `Activity. Latest: ${latest.message}` : 'Activity'}
      onClick={onOpen}
    >
      <Icon name="activity" />
      {latest ? (
        <>
          <time key={latest.id} dateTime={new Date(latest.time).toISOString()}>
            {formatTime(latest.time)}
          </time>
          <span key={`m${latest.id}`} className="bar-message">
            {latest.message}
          </span>
        </>
      ) : (
        <span className="bar-message">No activity yet</span>
      )}
    </button>
  )
}

function SetupChoices({ onAdd }: { onAdd: (path: string) => void }) {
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

  if (blitzPath === undefined) return <div className="setup" aria-busy="true" />

  return (
    <div className="setup">
      {blitzPath && (
        <button
          type="button"
          className="choice is-primary"
          style={{ '--i': 0 } as CSSProperties}
          onClick={() => onAdd(blitzPath)}
        >
          <span className="choice-mark">
            <Bolt />
          </span>
          <span className="choice-text">
            <span className="choice-title">Use Blitz</span>
            <span className="choice-note" title={blitzPath}>
              Found at {blitzPath}
            </span>
          </span>
        </button>
      )}
      <button
        type="button"
        className="choice"
        style={{ '--i': 1 } as CSSProperties}
        onClick={() => void choose()}
      >
        <span className="choice-mark">
          <Icon name="folder" size={18} />
        </span>
        <span className="choice-text">
          <span className="choice-title">{blitzPath ? 'Choose another app' : 'Choose an app'}</span>
          <span className="choice-note">A program or a shortcut to one</span>
        </span>
      </button>
      <p className="setup-note" style={{ '--i': 2 } as CSSProperties}>
        It opens when League of Legends, Valorant or TFT starts and closes when you stop playing.
        You can add more apps later in Settings.
      </p>
    </div>
  )
}
