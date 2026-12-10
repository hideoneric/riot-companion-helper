import { Fragment, useEffect, useId, useState, type ReactNode } from 'react'
import {
  GAMES,
  fileName,
  helperImageName,
  helperLabel,
  isImageName,
  type AppSettings,
  type AppState,
  type HelperConfig,
  type LogEntry
} from '../../../shared/types'
import { formatTime } from '../lib/display'
import { appStartedAt } from '../lib/session'
import { AppIcon, Icon, Row, Section, Switch } from './controls'

interface Props {
  helper: HelperConfig
  settings: AppSettings
  state: AppState
  logs: LogEntry[]
  onChange: (patch: Partial<HelperConfig>) => void
  onRemove: () => void
}

/** Everything about one companion app, on its own page. */
export function HelperPanel({ helper, settings, state, logs, onChange, onRemove }: Props) {
  const label = helperLabel(helper)
  const running = state.helpersRunning[helper.id] ?? false
  const isShortcut = helper.path.toLowerCase().endsWith('.lnk')
  const canDetect = helperImageName(helper) !== ''

  const changePath = async (): Promise<void> => {
    const path = await window.api.pickApp()
    if (!path || path === helper.path) return
    // A new .exe names its own process; a shortcut keeps the chosen process name.
    onChange({ path, processName: path.toLowerCase().endsWith('.exe') ? '' : helper.processName })
  }

  const openedAt = running ? appStartedAt(logs, label) : null
  const summary = !helper.enabled ? (
    'Off'
  ) : !canDetect ? (
    'Not tracked'
  ) : running ? (
    <span
      className="is-open"
      title={openedAt === null ? undefined : `Since ${formatTime(openedAt)}`}
    >
      Open
    </span>
  ) : (
    'Closed'
  )

  return (
    <div className="page">
      <div className="card app-head">
        <AppIcon helper={helper} size={32} />
        <div className="row-text">
          <span className="app-name">{label}</span>
          <span className="row-description">{summary}</span>
        </div>
        <button
          type="button"
          className="button"
          title="Remove. You can undo this. (Del)"
          aria-label={`Remove ${label}`}
          onClick={onRemove}
        >
          Remove
        </button>
      </div>

      {!canDetect && (
        <div className="bar is-warning" role="note">
          <Icon name="warning" size={16} />
          <p>
            {label} opens with your games but never closes, because a shortcut doesn&apos;t name a
            process. Start {label}, then pick it under Process name.
          </p>
        </div>
      )}

      <Section id="games-heading" title="Opens with">
        <div className="group" role="group" aria-labelledby="games-heading">
          {GAMES.map((game) => (
            <Row
              key={game.id}
              title={game.name}
              titleId={`pick-${game.id}`}
              description={settings[game.enabledKey] ? undefined : 'Off in Settings'}
            >
              <Switch
                checked={helper.gameBindings[game.id]}
                labelledBy={`pick-${game.id}`}
                onChange={(bound) =>
                  onChange({ gameBindings: { ...helper.gameBindings, [game.id]: bound } })
                }
              />
            </Row>
          ))}
        </div>
      </Section>

      <Section id="behaviour-heading" title="Behaviour">
        <div className="group">
          <Row title="Open automatically" titleId="helper-enabled">
            <Switch
              checked={helper.enabled}
              labelledBy="helper-enabled"
              onChange={(enabled) => onChange({ enabled })}
            />
          </Row>
          <Row
            title="Close when no game is running"
            titleId="helper-idle"
            description={canDetect ? undefined : 'Needs a process name'}
          >
            <Switch
              checked={helper.closeWhenIdle}
              labelledBy="helper-idle"
              onChange={(closeWhenIdle) => onChange({ closeWhenIdle })}
            />
          </Row>
        </div>
      </Section>

      <Section id="program-heading" title="Program">
        <div className="group">
          <Row
            title="Location"
            description={
              <span className="path" title={helper.path}>
                {breakablePath(helper.path)}
              </span>
            }
          >
            <button type="button" className="button" onClick={() => void changePath()}>
              Change
            </button>
          </Row>
          <ProcessNameField
            helper={helper}
            warn={isShortcut && !helper.processName}
            onCommit={(processName) => onChange({ processName })}
          />
        </div>
      </Section>
    </div>
  )
}

/** A path that may wrap after each folder instead of mid-word. */
function breakablePath(path: string): ReactNode[] {
  return path.split('\\').flatMap((part, index) =>
    index === 0
      ? [part]
      : [
          <Fragment key={index}>
            {'\\'}
            <wbr />
          </Fragment>,
          part
        ]
  )
}

function ProcessNameField({
  helper,
  warn,
  onCommit
}: {
  helper: HelperConfig
  warn: boolean
  onCommit: (processName: string) => void
}) {
  const inputId = useId()
  const listId = useId()
  const [draft, setDraft] = useState(helper.processName)
  const [invalid, setInvalid] = useState(false)
  const [processes, setProcesses] = useState<string[] | null>(null)

  useEffect(() => setDraft(helper.processName), [helper.processName])

  const loadProcesses = (): void => {
    if (processes) return
    window.api
      .listProcesses()
      .then(setProcesses)
      .catch(() => setProcesses([]))
  }

  const commit = (): void => {
    // A pasted full path becomes its file name.
    let name = fileName(draft.trim())
    if (name && !name.toLowerCase().endsWith('.exe')) name += '.exe'
    setDraft(name)
    if (name && !isImageName(name)) return setInvalid(true)
    setInvalid(false)
    if (name !== helper.processName) onCommit(name)
  }

  const derived = helperImageName({ path: helper.path, processName: '' })
  const showWarning = warn || invalid
  const hint = invalid
    ? 'Not saved. Use just the program name, such as Blitz.exe.'
    : warn
      ? 'Start the app, then pick it here.'
      : null

  return (
    <div className={`row field-row${showWarning ? ' is-warning' : ''}`}>
      <div className="row-text">
        <label htmlFor={inputId} className="row-title">
          Process name
        </label>
        {hint && (
          <p id={`${inputId}-hint`} className="row-description">
            {hint}
          </p>
        )}
      </div>
      <div className="row-control">
        <span className="input-wrap">
          <input
            id={inputId}
            className="input"
            list={listId}
            value={draft}
            placeholder={derived || 'Pick a running program'}
            spellCheck={false}
            autoComplete="off"
            aria-describedby={hint ? `${inputId}-hint` : undefined}
            aria-invalid={showWarning || undefined}
            onFocus={loadProcesses}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
              if (event.key === 'Escape' && draft !== helper.processName) {
                // Escape reverts an edit that hasn't been saved yet.
                event.preventDefault()
                setDraft(helper.processName)
                setInvalid(false)
              }
            }}
          />
        </span>
        <datalist id={listId}>
          {processes?.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </div>
    </div>
  )
}
