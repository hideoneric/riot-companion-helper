import { useCallback, useEffect, useRef, useState } from 'react'
import {
  allGamesBound,
  type AppSettings,
  type AppState,
  type HelperConfig,
  type LogEntry,
  type SettingsPatch,
  type UpdateStatus
} from '../../../shared/types'

const MAX_LOGS = 200

export interface AppData {
  settings: AppSettings | null
  state: AppState | null
  logs: LogEntry[]
  update: UpdateStatus
  version: string
  saveError: string | null
  dismissSaveError: () => void
  updateSettings: (patch: SettingsPatch) => void
  updateHelper: (id: string, patch: Partial<HelperConfig>) => void
  /** Adds an app and returns its id. */
  addHelper: (path: string) => string
  removeHelper: (id: string) => void
  /** Puts a removed app back at its old position. */
  restoreHelper: (helper: HelperConfig, index: number) => void
}

/** Loads everything the window shows and keeps it in sync with the main process. */
export function useAppData(): AppData {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [state, setState] = useState<AppState | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [update, setUpdate] = useState<UpdateStatus>({ status: 'idle' })
  const [version, setVersion] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)
  // Helper edits build on the latest saved settings, not on a possibly stale render.
  const settingsRef = useRef<AppSettings | null>(null)

  const applySettings = useCallback((next: AppSettings) => {
    settingsRef.current = next
    setSettings(next)
  }, [])

  useEffect(() => {
    const { api } = window
    const unsubscribe = [
      api.onStateChange(setState),
      api.onSettingsChange(applySettings),
      api.onUpdateStatus(setUpdate),
      api.onLog((entry) =>
        setLogs((previous) =>
          previous.some((item) => item.id === entry.id)
            ? previous
            : [...previous, entry].slice(-MAX_LOGS)
        )
      )
    ]

    void Promise.all([
      api.getSettings(),
      api.getState(),
      api.getLogs(),
      api.getUpdateStatus(),
      api.getInfo()
    ]).then(([initialSettings, initialState, history, updateStatus, info]) => {
      applySettings(initialSettings)
      setState(initialState)
      setLogs((live) => mergeLogs(history, live))
      setUpdate(updateStatus)
      setVersion(info.version)
    })

    return () => unsubscribe.forEach((off) => off())
  }, [applySettings])

  const updateSettings = useCallback(
    (patch: SettingsPatch) => {
      window.api
        .updateSettings(patch)
        .then((saved) => {
          applySettings(saved)
          setSaveError(null)
        })
        .catch((error: Error) => {
          setSaveError(error.message)
          // Drop any optimistic helper edit and show what is really saved.
          void window.api.getSettings().then(applySettings)
        })
    },
    [applySettings]
  )

  const setHelpers = useCallback(
    (change: (helpers: HelperConfig[]) => HelperConfig[]) => {
      const current = settingsRef.current
      if (!current) return
      // Apply the edit at once, so a second edit before the save returns builds on this one.
      const helpers = change(current.helpers)
      applySettings({ ...current, helpers })
      updateSettings({ helpers })
    },
    [applySettings, updateSettings]
  )

  return {
    settings,
    state,
    logs,
    update,
    version,
    saveError,
    dismissSaveError: () => setSaveError(null),
    updateSettings,
    updateHelper: (id, patch) =>
      setHelpers((helpers) => helpers.map((h) => (h.id === id ? { ...h, ...patch } : h))),
    addHelper: (path) => {
      const id = crypto.randomUUID()
      setHelpers((helpers) => [
        ...helpers,
        {
          id,
          path,
          processName: '',
          enabled: true,
          closeWhenIdle: true,
          gameBindings: allGamesBound()
        }
      ])
      return id
    },
    removeHelper: (id) => setHelpers((helpers) => helpers.filter((h) => h.id !== id)),
    restoreHelper: (helper, index) =>
      setHelpers((helpers) =>
        helpers.some((h) => h.id === helper.id)
          ? helpers
          : [...helpers.slice(0, index), helper, ...helpers.slice(index)]
      )
  }
}

/** History from the main process plus any live entries that arrived while it loaded. */
function mergeLogs(history: LogEntry[], live: LogEntry[]): LogEntry[] {
  const known = new Set(history.map((entry) => entry.id))
  return [...history, ...live.filter((entry) => !known.has(entry.id))].slice(-MAX_LOGS)
}
