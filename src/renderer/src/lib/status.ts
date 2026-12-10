import {
  GAMES,
  helperImageName,
  helperLabel,
  joinNames,
  type AppSettings,
  type AppState,
  type GameId,
  type HelperConfig,
  type LogEntry
} from '../../../shared/types'
import { SHORT_NAMES, gameStartedAt, runningFor } from './session'

export type StatusTone = 'setup' | 'paused' | 'off' | 'error' | 'live' | 'watching'

export interface StatusSummary {
  tone: StatusTone
  title: string
  detail: string
}

/** The one-sentence answer to "what is the app doing right now?". */
export function describeStatus(settings: AppSettings, state: AppState): StatusSummary {
  const enabledHelpers = settings.helpers.filter((helper) => helper.enabled)

  if (settings.helpers.length === 0) {
    return {
      tone: 'setup',
      title: 'Choose a companion app',
      detail: 'It opens when a game starts and closes when you stop playing.'
    }
  }
  if (!settings.monitoringEnabled) {
    return {
      tone: 'paused',
      title: 'Paused',
      detail: "Companion apps won't open or close until you resume."
    }
  }
  if (enabledHelpers.length === 0) {
    return {
      tone: 'off',
      title: 'All companion apps are off',
      detail: 'Turn one on to start watching for games.'
    }
  }
  if (state.detectionError) {
    return {
      tone: 'error',
      title: "Can't read running processes",
      detail: state.detectionError
    }
  }

  const runningGames = GAMES.filter((game) => state.gamesRunning[game.id])
  if (runningGames.length > 0) {
    // The sidebar lamp and the game's row already name the game, so the headline names the apps.
    const open = enabledHelpers.filter((helper) => state.helpersRunning[helper.id])
    // Apps that should open for a running game but aren't seen yet. A shortcut without a process
    // name can never be seen, so it isn't waited for.
    const waiting = enabledHelpers.filter(
      (helper) =>
        !state.helpersRunning[helper.id] &&
        helperImageName(helper) !== '' &&
        runningGames.some((game) => settings[game.enabledKey] && helper.gameBindings[game.id])
    )
    const waitingFor = `Waiting for ${joinNames(waiting.map(helperLabel))}`
    if (open.length === 0) {
      const games = joinNames(runningGames.map((game) => game.name))
      const verb = runningGames.length > 1 ? 'are' : 'is'
      return waiting.length
        ? { tone: 'live', title: waitingFor, detail: `${games} ${verb} running.` }
        : { tone: 'live', title: `${games} ${verb} running`, detail: 'No companion app is open.' }
    }
    return {
      tone: 'live',
      title: `${joinNames(open.map(helperLabel))} ${open.length > 1 ? 'are' : 'is'} open`,
      detail: waiting.length ? `${waitingFor}.` : closingNote(open)
    }
  }

  const watchedGames = GAMES.filter(
    (game) => settings[game.enabledKey] && enabledHelpers.some((h) => h.gameBindings[game.id])
  )
  if (watchedGames.length === 0) {
    return {
      tone: 'off',
      title: 'No games selected',
      detail: "Turn on a game in Settings, or pick games on an app's page."
    }
  }
  const apps = joinNames(enabledHelpers.map(helperLabel))
  const verb = enabledHelpers.length > 1 ? 'open' : 'opens'
  // Short names keep the sentence to two lines and never split "League of Legends" across them.
  const games = joinNames(
    watchedGames.map((game) => SHORT_NAMES[game.id]),
    'or'
  )
  return {
    tone: 'watching',
    title: 'Watching for games',
    detail: `${apps} ${verb} when ${games} starts.`
  }
}

/** What happens to the open apps when the game ends. */
function closingNote(open: HelperConfig[]): string {
  const closers = open.filter((helper) => helper.closeWhenIdle)
  const many = open.length > 1
  if (closers.length === open.length) {
    return `${many ? 'They close' : 'It closes'} when you stop playing.`
  }
  if (closers.length === 0) {
    return `${many ? 'They stay' : 'It stays'} open after you stop playing.`
  }
  const names = joinNames(closers.map(helperLabel))
  return `${names} ${closers.length > 1 ? 'close' : 'closes'} when you stop playing.`
}

/** Enabled helpers that follow a game. */
export function helpersForGame(settings: AppSettings, game: GameId): HelperConfig[] {
  return settings.helpers.filter((helper) => helper.enabled && helper.gameBindings[game])
}

export interface LampText {
  tone: StatusTone
  /** The state in a word or a game's name. */
  title: string
  /** One short line under it. */
  detail: string
}

/** The two lines in the sidebar's status block. The block's look carries the tone. */
export function describeLamp(
  settings: AppSettings,
  state: AppState,
  logs: readonly LogEntry[],
  now: number
): LampText {
  const { tone } = describeStatus(settings, state)
  switch (tone) {
    case 'setup':
      return { tone, title: 'Not set up', detail: 'Add an app to start' }
    case 'paused':
      return { tone, title: 'Paused', detail: 'Not watching games' }
    case 'off':
      return { tone, title: 'Nothing to watch', detail: 'Turn on an app' }
    case 'error':
      return { tone, title: "Can't see games", detail: 'Process check failed' }
    case 'live': {
      const running = GAMES.filter((game) => state.gamesRunning[game.id])
      if (running.length > 1) {
        return {
          tone,
          title: joinNames(running.map((game) => SHORT_NAMES[game.id])),
          detail: 'Running'
        }
      }
      const startedAt = gameStartedAt(logs, running[0])
      return {
        tone,
        title: running[0].name,
        detail: startedAt === null ? 'Running' : runningFor(now - startedAt)
      }
    }
    default: {
      const watched = GAMES.filter(
        (game) => settings[game.enabledKey] && helpersForGame(settings, game.id).length > 0
      )
      return {
        tone,
        title: 'Watching',
        detail:
          watched.length === GAMES.length
            ? 'All three games'
            : joinNames(watched.map((game) => SHORT_NAMES[game.id]))
      }
    }
  }
}
