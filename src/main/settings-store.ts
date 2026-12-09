import Store from 'electron-store'
import { randomUUID } from 'crypto'
import {
  isImageName,
  MAX_HELPERS,
  type AppSettings,
  type HelperConfig,
  type SettingsPatch
} from '../shared/types'

export const DEFAULT_SETTINGS: AppSettings = {
  helpers: [],
  monitoringEnabled: true,
  leagueEnabled: true,
  valorantEnabled: true,
  tftEnabled: true,
  pollingInterval: 3,
  launchWithWindows: false,
  startMinimized: false
}

/** Keys written by versions before 2.1 that nothing reads any more. */
const LEGACY_KEYS = [
  'blitzPath',
  'blitzName',
  'blitzEnabled',
  'blitzVisible',
  'porofessorPath',
  'porofessorName',
  'porofessorEnabled',
  'porofessorVisible',
  'themeColor'
]

const APP_PATH = /\.(exe|lnk)$/i

let store: Store<AppSettings> | null = null
let cached: AppSettings | null = null

function getStore(): Store<AppSettings> {
  store ??= new Store<AppSettings>({ defaults: DEFAULT_SETTINGS })
  return store
}

export function getSettings(): AppSettings {
  if (cached) return cached
  const s = getStore()
  const raw = s.store as unknown as Record<string, unknown>
  // Versions before 2.0 kept the apps in blitzPath and porofessorPath instead of helpers.
  const migrated = sanitizeHelpers(raw.helpers).length === 0 && legacyHelpers(raw)
  if (migrated) raw.helpers = migrated
  for (const key of LEGACY_KEYS) {
    if (s.has(key)) s.delete(key as keyof AppSettings)
  }
  cached = sanitizeSettings(raw)
  if (migrated) s.set({ helpers: cached.helpers })
  return cached
}

/** Merges a patch into the current settings, validates the result and persists it in one write. */
export function updateSettings(patch: SettingsPatch): AppSettings {
  const next = sanitizeSettings({ ...getSettings(), ...patch })
  getStore().set(next)
  cached = next
  return next
}

/** Turns untrusted input (the settings file or a renderer patch) into valid settings. */
export function sanitizeSettings(input: unknown): AppSettings {
  const raw = isObject(input) ? input : {}
  const bool = (key: keyof AppSettings): boolean =>
    typeof raw[key] === 'boolean' ? (raw[key] as boolean) : (DEFAULT_SETTINGS[key] as boolean)

  return {
    helpers: sanitizeHelpers(raw.helpers),
    monitoringEnabled: bool('monitoringEnabled'),
    leagueEnabled: bool('leagueEnabled'),
    valorantEnabled: bool('valorantEnabled'),
    tftEnabled: bool('tftEnabled'),
    pollingInterval: clampInterval(raw.pollingInterval),
    launchWithWindows: bool('launchWithWindows'),
    startMinimized: bool('startMinimized')
  }
}

/** Helpers built from the pre-2.0 keys, or false when those keys hold no app. */
function legacyHelpers(raw: Record<string, unknown>): unknown[] | false {
  const helpers = [
    { id: 'helper-1', path: raw.blitzPath, enabled: raw.blitzEnabled },
    { id: 'helper-2', path: raw.porofessorPath, enabled: raw.porofessorEnabled }
  ]
  return sanitizeHelpers(helpers).length > 0 && helpers
}

function sanitizeHelpers(input: unknown): HelperConfig[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const helpers: HelperConfig[] = []

  for (const [index, item] of input.entries()) {
    if (!isObject(item) || typeof item.path !== 'string') continue
    const path = item.path.trim()
    // Older versions kept empty placeholder slots; those are dropped.
    if (!APP_PATH.test(path)) continue

    let id = typeof item.id === 'string' && item.id ? item.id : randomUUID()
    if (seen.has(id)) id = randomUUID()
    seen.add(id)

    const processName = typeof item.processName === 'string' ? item.processName.trim() : ''
    const bindings = isObject(item.gameBindings) ? item.gameBindings : {}

    helpers.push({
      id,
      path,
      processName: isImageName(processName) ? processName : '',
      enabled: item.enabled !== false,
      // Before 2.1 only the first slot (Blitz) was closed while no game ran, so settings
      // saved without this field keep that behaviour.
      closeWhenIdle: typeof item.closeWhenIdle === 'boolean' ? item.closeWhenIdle : index === 0,
      gameBindings: {
        league: bindings.league !== false,
        valorant: bindings.valorant !== false,
        // TFT used to run inside the League client, so apps saved before TFT had its own
        // client keep following it wherever they followed League.
        tft: typeof bindings.tft === 'boolean' ? bindings.tft : bindings.league !== false
      }
    })
    if (helpers.length === MAX_HELPERS) break
  }
  return helpers
}

function clampInterval(value: unknown): number {
  const n = typeof value === 'number' ? Math.round(value) : NaN
  return Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : DEFAULT_SETTINGS.pollingInterval
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Test hook: forget the cached settings and store instance. */
export function resetSettingsCacheForTests(): void {
  store = null
  cached = null
}
