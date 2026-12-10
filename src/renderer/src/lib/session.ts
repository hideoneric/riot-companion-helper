import type { Game, GameId, LogEntry } from '../../../shared/types'

/** Short game names for tight spots such as the sidebar and the app page. */
export const SHORT_NAMES: Record<GameId, string> = {
  league: 'League',
  valorant: 'Valorant',
  tft: 'TFT'
}

/**
 * When a running game started, read from the activity log ("League of Legends started").
 * Returns null when the log no longer holds the start, so callers show no time at all.
 */
export function gameStartedAt(logs: readonly LogEntry[], game: Pick<Game, 'name'>): number | null {
  for (let index = logs.length - 1; index >= 0; index--) {
    const { message, time } = logs[index]
    if (message === `${game.name} started`) return time
    if (message === `${game.name} closed`) return null
  }
  return null
}

/**
 * When a companion app was last started by this app, read from the activity log ("Started Blitz").
 * Returns null when it closed since, or the log no longer holds the start.
 */
export function appStartedAt(logs: readonly LogEntry[], label: string): number | null {
  for (let index = logs.length - 1; index >= 0; index--) {
    const { message, time } = logs[index]
    if (message === `Started ${label}`) return time
    if (message === `Closed ${label}`) return null
  }
  return null
}

/** "Started just now", "Running for 12 min", "Running for 1 h 05 min". */
export function runningFor(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)
  if (minutes < 1) return 'Started just now'
  if (minutes < 60) return `Running for ${minutes} min`
  const hours = Math.floor(minutes / 60)
  return `Running for ${hours} h ${String(minutes % 60).padStart(2, '0')} min`
}
