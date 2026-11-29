import { Fragment, useEffect, useId, useState, type ReactNode } from 'react'
import {
  GAMES,
  fileName,
  helperImageName,
  helperLabel,
  isImageName,
  type AppSettings,
  type HelperConfig
} from '../../../shared/types'
import { LOGOS, SHORT_NAMES } from '../lib/display'
import { joinNames } from '../lib/status'
import { Icon, Row, Switch } from './controls'

interface Props {
  helper: HelperConfig
  settings: AppSettings
  running: boolean
  onChange: (patch: Partial<HelperConfig>) => void
  onRemove: () => void
}

/** Everything about one companion app. Lives in its own sheet. */
export function HelperPanel({ helper, settings, running, onChange, onRemove }: Props) {
  const label = helperLabel(helper)
  const isShortcut = helper.path.toLowerCase().endsWith('.lnk')
  const canDetect = helperImageName(helper) !== ''
  const offGames = GAMES.filter(
    (game) => helper.gameBindings[game.id] && !settings[game.enabledKey]
  ).map((game) => SHORT_NAMES[game.id])

  const changePath = async (): Promise<void> => {
    const path = await window.api.pickApp()
    if (!path || path === helper.path) return
    // A new .exe names its own process; a shortcut keeps the chosen process name.
    onChange({ path, processName: path.toLowerCase().endsWith('.exe') ? '' : helper.processName })
  }

  return (
    <>
      <div className="app-head">
        <span className="avatar avatar-large" aria-hidden="true">
          {label.charAt(0)}
        </span>
        <div className="app-head-text">
          <span className={`state-tag${running ? ' is-open' : ''}`}>
            {running ? 'Open now' : 'Closed'}
          </span>
          <span className="app-path" title={helper.path}>
            {breakablePath(helper.path)}
          </span>
        </div>
        <button type="button" className="button" onClick={() => void changePath()}>
          <Icon name="folder" />
          Change
        </button>
      </div>

      {!canDetect && (
        <div className="callout" role="note">
          <Icon name="warning" size={18} />
          <div>
            <p className="callout-title">The app can&apos;t tell when {label} is open</p>
            <p>
              {fileName(helper.path)} is a shortcut, so it doesn&apos;t name a process. Start{' '}
              {label}, then pick its process under Process name below. Until then {label} opens with
              your games but never closes.
            </p>
          </div>
        </div>
      )}

      <div className="group">
        <Row title={`Open ${label} automatically`} titleId="helper-enabled">
          <Switch
            checked={helper.enabled}
            labelledBy="helper-enabled"
            onChange={(enabled) => onChange({ enabled })}
          />
        </Row>
        <Row
          title="Opens with"
          titleId="helper-games"
          description={
            offGames.length
              ? `${joinNames(offGames)} ${offGames.length > 1 ? 'are' : 'is'} off on the home screen.`
              : undefined
          }
        >
          <div className="toggles" role="group" aria-labelledby="helper-games">
            {GAMES.map((game) => (
              <button
                key={game.id}
                type="button"
                className="toggle"
                aria-pressed={helper.gameBindings[game.id]}
                onClick={() =>
                  onChange({
                    gameBindings: {
                      ...helper.gameBindings,
                      [game.id]: !helper.gameBindings[game.id]
                    }
                  })
                }
              >
                <img src={LOGOS[game.id]} alt="" />
                {SHORT_NAMES[game.id]}
              </button>
            ))}
          </div>
        </Row>
        <Row
          title="Close when no game is running"
          titleId="helper-idle"
          description={
            canDetect
              ? 'Also closes it if you opened it yourself.'
              : 'Works once a process name is set.'
          }
        >
          <Switch
            checked={helper.closeWhenIdle}
            labelledBy="helper-idle"
            onChange={(closeWhenIdle) => onChange({ closeWhenIdle })}
          />
        </Row>
      </div>

      <ProcessNameField
        helper={helper}
        warn={isShortcut && !helper.processName}
        onCommit={(processName) => onChange({ processName })}
      />

      <button type="button" className="button-text is-danger remove" onClick={onRemove}>
        <Icon name="trash" />
        Remove {label}
      </button>
    </>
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
      ? 'Start the app, then click here and pick it from the list of running programs.'
      : derived
        ? `Leave empty to use ${derived}.`
        : 'The name the app runs under, such as Blitz.exe.'

  return (
    <div className={`field${showWarning ? ' is-warning' : ''}`}>
      <label htmlFor={inputId} className="field-label">
        Process name
      </label>
      <input
        id={inputId}
        className="input"
        list={listId}
        value={draft}
        placeholder={derived || 'Pick a running program'}
        spellCheck={false}
        autoComplete="off"
        aria-describedby={`${inputId}-hint`}
        aria-invalid={showWarning || undefined}
        onFocus={loadProcesses}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape' && draft !== helper.processName) {
            // First Escape reverts the edit; the next one closes the sheet.
            event.preventDefault()
            setDraft(helper.processName)
            setInvalid(false)
          }
        }}
      />
      <datalist id={listId}>
        {processes?.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <p id={`${inputId}-hint`} className="field-hint">
        {hint}
      </p>
    </div>
  )
}
