import {
  GAMES,
  helperLabel,
  type AppSettings,
  type AppState,
  type GameId,
  type HelperConfig
} from '../../../shared/types'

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
      detail: 'Pick the app to open with your games, such as Blitz.'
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
      detail: 'Turn one on in Settings to start watching for games.'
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
    const openApps = enabledHelpers
      .filter((helper) => state.helpersRunning[helper.id])
      .map(helperLabel)
    return {
      tone: 'live',
      title: `${joinNames(runningGames.map((game) => game.name))} ${runningGames.length > 1 ? 'are' : 'is'} running`,
      detail: openApps.length
        ? `${joinNames(openApps)} ${openApps.length > 1 ? 'are' : 'is'} open.`
        : 'No companion app is open.'
    }
  }

  const watchedGames = GAMES.filter(
    (game) => settings[game.enabledKey] && enabledHelpers.some((h) => h.gameBindings[game.id])
  )
  if (watchedGames.length === 0) {
    return {
      tone: 'off',
      title: 'No games selected',
      detail: 'Turn on League of Legends or Valorant below.'
    }
  }
  const apps = joinNames(enabledHelpers.map(helperLabel))
  const verb = enabledHelpers.length > 1 ? 'open' : 'opens'
  const games = joinNames(
    watchedGames.map((game) => game.name),
    'or'
  )
  return {
    tone: 'watching',
    title: 'Watching for games',
    detail: `${apps} ${verb} when ${games} starts.`
  }
}

/** Enabled helpers that follow a game. */
export function helpersForGame(settings: AppSettings, game: GameId): HelperConfig[] {
  return settings.helpers.filter((helper) => helper.enabled && helper.gameBindings[game])
}

export function joinNames(names: string[], conjunction: 'and' | 'or' = 'and'): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} ${conjunction} ${names[names.length - 1]}`
}
