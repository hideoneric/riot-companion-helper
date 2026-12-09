// Types and pure helpers shared by the main process, preload and renderer.

export type GameId = 'league' | 'valorant' | 'tft'

export interface Game {
  id: GameId
  name: string
  /** Image names of the processes that mean "this game is open". Any one of them counts. */
  processNames: readonly string[]
  /** Settings key that turns automation for this game on or off. */
  enabledKey: 'leagueEnabled' | 'valorantEnabled' | 'tftEnabled'
}

export const GAMES: readonly Game[] = [
  {
    id: 'league',
    name: 'League of Legends',
    processNames: ['LeagueClient.exe'],
    enabledKey: 'leagueEnabled'
  },
  {
    id: 'valorant',
    name: 'Valorant',
    processNames: ['VALORANT.exe'],
    enabledKey: 'valorantEnabled'
  },
  {
    // TFT has its own client, separate from League. TFTClient.exe starts the Unreal
    // executable, so either one means the game is open.
    id: 'tft',
    name: 'Teamfight Tactics',
    processNames: ['TFTClient.exe', 'TFTClient-Win64-Shipping.exe'],
    enabledKey: 'tftEnabled'
  }
]

/** Every game marked as not running. */
export function noGamesRunning(): Record<GameId, boolean> {
  return { league: false, valorant: false, tft: false }
}

/** Every game bound to a companion app, the default for a new app. */
export function allGamesBound(): Record<GameId, boolean> {
  return { league: true, valorant: true, tft: true }
}

export interface HelperConfig {
  id: string
  /** Absolute path to an .exe or .lnk that starts the companion app. */
  path: string
  /** Image name used to detect and close the app. Empty means "derive from an .exe path". */
  processName: string
  enabled: boolean
  /** Close the app whenever none of its games are running. */
  closeWhenIdle: boolean
  gameBindings: Record<GameId, boolean>
}

export interface AppSettings {
  helpers: HelperConfig[]
  monitoringEnabled: boolean
  leagueEnabled: boolean
  valorantEnabled: boolean
  tftEnabled: boolean
  /** Seconds between process checks, 1-10. */
  pollingInterval: number
  launchWithWindows: boolean
  startMinimized: boolean
}

export type SettingsPatch = Partial<AppSettings>

export interface AppState {
  /** True while the poller is actually checking processes. */
  watching: boolean
  gamesRunning: Record<GameId, boolean>
  /** Running state per helper id. */
  helpersRunning: Record<string, boolean>
  /** Last process detection error, cleared by the next successful check. */
  detectionError: string | null
}

export type LogLevel = 'info' | 'warn' | 'error'

export interface LogEntry {
  id: number
  /** Epoch milliseconds. */
  time: number
  level: LogLevel
  message: string
}

export type UpdateStatus =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'not-available' }
  | { status: 'downloading'; version: string; progress: number }
  | { status: 'ready'; version: string }
  | { status: 'error'; message: string }

export const MAX_HELPERS = 4
export const POLLING_INTERVALS = [1, 2, 3, 5, 10] as const

/** A bare image name such as "Blitz.exe": no directories and no characters Windows forbids. */
export function isImageName(name: string): boolean {
  return /^[^\\/:*?"<>|]+\.exe$/i.test(name)
}

/** File name of a Windows path, without directories. */
export function fileName(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? ''
}

/** Image name the poller looks for, or '' when it can't be known (a .lnk without a process name). */
export function helperImageName(helper: Pick<HelperConfig, 'path' | 'processName'>): string {
  if (helper.processName) return helper.processName
  const name = fileName(helper.path)
  return name.toLowerCase().endsWith('.exe') ? name : ''
}

/** Human name for a helper, e.g. "C:\\...\\Blitz.exe" becomes "Blitz". */
export function helperLabel(helper: Pick<HelperConfig, 'path' | 'processName'>): string {
  const source = fileName(helper.path) || helper.processName
  return source.replace(/\.(exe|lnk)$/i, '') || 'Companion app'
}

/** "A", "A and B", "A, B and C". */
export function joinNames(names: string[], conjunction: 'and' | 'or' = 'and'): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} ${conjunction} ${names[names.length - 1]}`
}
