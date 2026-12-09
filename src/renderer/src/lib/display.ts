import { joinNames, type GameId, type HelperConfig, type UpdateStatus } from '../../../shared/types'
import leagueLogo from '../assets/league-logo.svg'
import valorantLogo from '../assets/valorant-logo.svg'
import tftLogo from '../assets/tft-logo.svg'

export const LOGOS: Record<GameId, string> = {
  league: leagueLogo,
  valorant: valorantLogo,
  tft: tftLogo
}

export const SHORT_NAMES: Record<GameId, string> = {
  league: 'League',
  valorant: 'Valorant',
  tft: 'TFT'
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

export function formatTime(epochMs: number): string {
  return timeFormat.format(epochMs)
}

/** One line under a companion app's name, e.g. "Opens with League, Valorant and TFT". */
export function helperSummary(helper: HelperConfig): string {
  if (!helper.enabled) return 'Off'
  const games = (Object.keys(SHORT_NAMES) as GameId[]).filter((id) => helper.gameBindings[id])
  if (games.length === 0) return 'No game opens it'
  return `Opens with ${joinNames(games.map((id) => SHORT_NAMES[id]))}`
}

export function updateText(update: UpdateStatus, requested: boolean): string {
  switch (update.status) {
    case 'checking':
      return 'Checking for updates…'
    case 'downloading':
      return `Downloading version ${update.version}, ${update.progress}% done`
    case 'ready':
      return `Version ${update.version} is ready. It installs when no game is running.`
    case 'not-available':
      return requested ? "You're on the latest version." : 'Updates download on their own.'
    case 'error':
      return `Couldn't check for updates: ${update.message}`
    default:
      return 'Updates download on their own.'
  }
}
