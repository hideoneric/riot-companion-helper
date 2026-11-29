import {
  GAMES,
  helperImageName,
  helperLabel,
  type AppSettings,
  type AppState,
  type GameId,
  type HelperConfig,
  type LogLevel
} from '../shared/types'
import type { ProcessDetector } from './process-detector'

export interface PollerDeps {
  detector: ProcessDetector
  launch: (target: string) => Promise<void>
  /** Resolves true when a process was closed. */
  close: (imageName: string) => Promise<boolean>
  log: (level: LogLevel, message: string) => void
  onStateChange: (state: AppState) => void
  /** Called once when detection has failed several times in a row. */
  onDetectionFailing?: (message: string) => void
}

const FAILURES_BEFORE_NOTICE = 3

/**
 * Watches the process list and starts or closes companion apps as games open and close.
 * It owns every launch and close decision; settings arrive through applySettings().
 */
export class Poller {
  private settings: AppSettings
  private state: AppState
  private timer: ReturnType<typeof setInterval> | null = null
  private running: Promise<void> | null = null
  private consecutiveFailures = 0
  /** Helper ids whose games were running on the previous check. */
  private activeHelpers = new Set<string>()
  /** Helper ids whose last close attempt failed, so the error is logged once. */
  private closeFailures = new Set<string>()

  constructor(
    private deps: PollerDeps,
    settings: AppSettings
  ) {
    this.settings = settings
    this.state = {
      watching: false,
      gamesRunning: { league: false, valorant: false },
      helpersRunning: {},
      detectionError: null
    }
  }

  getState(): AppState {
    return this.state
  }

  get anyGameRunning(): boolean {
    return GAMES.some((game) => this.state.gamesRunning[game.id])
  }

  /** Applies new settings: starts, stops or restarts polling and re-checks when rules changed. */
  applySettings(next: AppSettings): void {
    const prev = this.settings
    this.settings = next

    if (prev.monitoringEnabled !== next.monitoringEnabled) {
      this.deps.log('info', next.monitoringEnabled ? 'Monitoring resumed' : 'Monitoring paused')
    }

    if (!shouldWatch(next)) {
      this.stop()
      return
    }
    if (!this.timer || prev.pollingInterval !== next.pollingInterval) {
      this.start()
    } else {
      // Helpers or game rules may have changed; a check costs a few milliseconds.
      void this.tick()
    }
  }

  start(): void {
    if (!shouldWatch(this.settings)) return
    if (this.timer) clearInterval(this.timer)
    this.timer = setInterval(() => void this.tick(), this.settings.pollingInterval * 1000)
    this.setState({ watching: true })
    void this.tick()
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.activeHelpers.clear()
    this.consecutiveFailures = 0
    // Without polling the last snapshot goes stale, so the UI shows nothing as running.
    this.setState({
      watching: false,
      gamesRunning: { league: false, valorant: false },
      helpersRunning: {},
      detectionError: null
    })
  }

  /** Runs one check. Calls made while a check is running share it instead of overlapping. */
  tick(): Promise<void> {
    if (!this.timer) return Promise.resolve()
    this.running ??= this.check().finally(() => {
      this.running = null
    })
    return this.running
  }

  private async check(): Promise<void> {
    let processes: Set<string>
    try {
      processes = await this.deps.detector.snapshot()
    } catch (error) {
      // Game state is unknown, so nothing is launched or closed this round.
      const message = error instanceof Error ? error.message : String(error)
      this.consecutiveFailures++
      if (this.consecutiveFailures === FAILURES_BEFORE_NOTICE) {
        this.deps.log('error', `Can't read running processes: ${message}`)
        this.deps.onDetectionFailing?.(message)
        this.setState({ detectionError: message })
      }
      return
    }
    // Monitoring may have been turned off while the snapshot was running.
    if (!this.timer) return

    if (this.consecutiveFailures >= FAILURES_BEFORE_NOTICE) {
      this.deps.log('info', 'Process detection recovered')
    }
    this.consecutiveFailures = 0

    const has = (imageName: string): boolean => processes.has(imageName.toLowerCase())
    const gamesRunning = {} as Record<GameId, boolean>
    for (const game of GAMES) {
      const running = has(game.processName)
      if (running !== this.state.gamesRunning[game.id]) {
        this.deps.log('info', `${game.name} ${running ? 'started' : 'closed'}`)
      }
      gamesRunning[game.id] = running
    }

    const helpersRunning: Record<string, boolean> = {}
    await Promise.all(
      this.settings.helpers.map(async (helper) => {
        helpersRunning[helper.id] = await this.reconcile(helper, gamesRunning, has)
      })
    )
    // A stop() during a launch or close already reset the state, so this result is stale.
    if (!this.timer) return

    this.setState({ gamesRunning, helpersRunning, detectionError: null })
  }

  /** Launches or closes one helper and returns whether it is running afterwards. */
  private async reconcile(
    helper: HelperConfig,
    gamesRunning: Record<GameId, boolean>,
    has: (imageName: string) => boolean
  ): Promise<boolean> {
    const imageName = helperImageName(helper)
    const running = imageName ? has(imageName) : false
    if (!helper.enabled) {
      this.activeHelpers.delete(helper.id)
      return running
    }

    const label = helperLabel(helper)
    const active = GAMES.some(
      (game) =>
        gamesRunning[game.id] && this.settings[game.enabledKey] && helper.gameBindings[game.id]
    )
    const wasActive = this.activeHelpers.has(helper.id)
    if (active) this.activeHelpers.add(helper.id)
    else this.activeHelpers.delete(helper.id)

    if (active && !wasActive && !running) {
      try {
        await this.deps.launch(helper.path)
        this.deps.log('info', `Started ${label}`)
        return true
      } catch (error) {
        this.deps.log('error', `Couldn't start ${label}: ${(error as Error).message}`)
        return false
      }
    }

    if (!active && running && helper.closeWhenIdle) {
      try {
        const closed = await this.deps.close(imageName)
        this.closeFailures.delete(helper.id)
        if (closed) this.deps.log('info', `Closed ${label}`)
        return false
      } catch (error) {
        if (!this.closeFailures.has(helper.id)) {
          this.closeFailures.add(helper.id)
          this.deps.log('error', `Couldn't close ${label}: ${(error as Error).message}`)
        }
      }
    }
    return running
  }

  private setState(patch: Partial<AppState>): void {
    const next = { ...this.state, ...patch }
    if (JSON.stringify(next) === JSON.stringify(this.state)) return
    this.state = next
    this.deps.onStateChange(next)
  }
}

/** Polling is only useful while monitoring is on and at least one helper can be acted on. */
export function shouldWatch(settings: AppSettings): boolean {
  return settings.monitoringEnabled && settings.helpers.some((helper) => helper.enabled)
}
