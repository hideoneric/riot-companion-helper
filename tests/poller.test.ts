import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Poller, shouldWatch, type PollerDeps } from '../src/main/poller'
import type { AppSettings, HelperConfig } from '../src/shared/types'

const blitz: HelperConfig = {
  id: 'blitz',
  path: 'C:\\Apps\\Blitz\\Blitz.exe',
  processName: '',
  enabled: true,
  closeWhenIdle: true,
  gameBindings: { league: true, valorant: true, tft: true }
}

const porofessor: HelperConfig = {
  id: 'poro',
  path: 'C:\\Shortcuts\\Porofessor.lnk',
  processName: 'Porofessor.exe',
  enabled: true,
  closeWhenIdle: true,
  gameBindings: { league: true, valorant: false, tft: false }
}

function makeSettings(patch: Partial<AppSettings> = {}): AppSettings {
  return {
    helpers: [blitz],
    monitoringEnabled: true,
    leagueEnabled: true,
    valorantEnabled: true,
    tftEnabled: true,
    pollingInterval: 3,
    launchWithWindows: false,
    startMinimized: false,
    ...patch
  }
}

describe('Poller', () => {
  let processes: Set<string>
  let deps: { [K in keyof PollerDeps]: ReturnType<typeof vi.fn> } & PollerDeps
  let poller: Poller

  const running = (...names: string[]): void => {
    processes = new Set(names.map((name) => name.toLowerCase()))
  }
  const messages = (): string[] => deps.log.mock.calls.map((call) => call[1] as string)

  beforeEach(() => {
    vi.useFakeTimers()
    processes = new Set()
    deps = {
      detector: { snapshot: vi.fn(async () => processes), dispose: vi.fn() },
      launch: vi.fn(async () => {}),
      close: vi.fn(async () => true),
      log: vi.fn(),
      onStateChange: vi.fn(),
      onDetectionFailing: vi.fn()
    } as never
    poller = new Poller(deps, makeSettings())
  })

  afterEach(() => {
    poller.stop()
    vi.useRealTimers()
  })

  const start = async (): Promise<void> => {
    poller.start()
    await poller.tick()
  }

  it('starts a helper when a bound game opens, once', async () => {
    await start()
    running('LeagueClient.exe')
    await poller.tick()
    expect(poller.getState().helpersRunning.blitz).toBe(true)
    // Blitz may take a moment to show up; the next check must not start it again.
    await poller.tick()

    expect(deps.launch).toHaveBeenCalledOnce()
    expect(deps.launch).toHaveBeenCalledWith(blitz.path)
    expect(messages()).toContain('League of Legends started')
    expect(messages()).toContain('Started Blitz')
  })

  it('does not start a helper that is already open', async () => {
    running('LeagueClient.exe', 'Blitz.exe')
    await start()
    expect(deps.launch).not.toHaveBeenCalled()
  })

  it('closes a helper when its games close', async () => {
    running('LeagueClient.exe', 'Blitz.exe')
    await start()
    running('Blitz.exe')
    await poller.tick()

    expect(deps.close).toHaveBeenCalledWith('Blitz.exe')
    expect(messages()).toContain('Closed Blitz')
    expect(poller.getState().helpersRunning.blitz).toBe(false)
  })

  it('closes a helper that was opened while no game runs', async () => {
    running('Blitz.exe')
    await start()
    expect(deps.close).toHaveBeenCalledWith('Blitz.exe')
  })

  it('keeps the stopped state when monitoring is paused during a launch', async () => {
    await start()
    running('LeagueClient.exe')
    deps.launch.mockImplementationOnce(async () => poller.stop())
    await poller.tick()

    expect(poller.getState()).toMatchObject({
      watching: false,
      gamesRunning: { league: false, valorant: false, tft: false },
      helpersRunning: {}
    })
    expect(poller.anyGameRunning).toBe(false)
  })

  it('leaves a helper open when closeWhenIdle is off', async () => {
    poller = new Poller(deps, makeSettings({ helpers: [{ ...blitz, closeWhenIdle: false }] }))
    running('Blitz.exe')
    await start()
    expect(deps.close).not.toHaveBeenCalled()
  })

  it('leaves disabled helpers alone but still reports them', async () => {
    poller = new Poller(deps, makeSettings({ helpers: [{ ...blitz, enabled: false }, porofessor] }))
    running('LeagueClient.exe', 'Blitz.exe')
    await start()
    running('Blitz.exe')
    await poller.tick()

    expect(deps.close).not.toHaveBeenCalledWith('Blitz.exe')
    expect(poller.getState().helpersRunning.blitz).toBe(true)
  })

  it('respects game bindings and per-game switches', async () => {
    poller = new Poller(deps, makeSettings({ helpers: [porofessor], leagueEnabled: false }))
    running('VALORANT.exe')
    await start()
    running('LeagueClient.exe')
    await poller.tick()
    expect(deps.launch).not.toHaveBeenCalled()
  })

  it.each(['TFTClient.exe', 'TFTClient-Win64-Shipping.exe'])(
    'starts a helper when the TFT client runs as %s',
    async (imageName) => {
      await start()
      running(imageName)
      await poller.tick()

      expect(deps.launch).toHaveBeenCalledWith(blitz.path)
      expect(poller.getState().gamesRunning).toEqual({ league: false, valorant: false, tft: true })
      expect(messages()).toContain('Teamfight Tactics started')
    }
  )

  it('closes a helper when TFT closes and respects the TFT switch and binding', async () => {
    running('TFTClient.exe', 'Blitz.exe')
    await start()
    running('Blitz.exe')
    await poller.tick()
    expect(deps.close).toHaveBeenCalledWith('Blitz.exe')

    deps.launch.mockClear()
    poller.applySettings(makeSettings({ tftEnabled: false }))
    running('TFTClient.exe')
    await poller.tick()
    expect(deps.launch).not.toHaveBeenCalled()

    poller.applySettings(makeSettings({ helpers: [porofessor] }))
    await poller.tick()
    expect(deps.launch).not.toHaveBeenCalled()
  })

  it('uses the process name for shortcuts', async () => {
    poller = new Poller(deps, makeSettings({ helpers: [porofessor] }))
    running('LeagueClient.exe', 'Porofessor.exe')
    await start()
    expect(deps.launch).not.toHaveBeenCalled()
    expect(poller.getState().helpersRunning.poro).toBe(true)
  })

  it('logs a failed launch as an error', async () => {
    deps.launch.mockRejectedValueOnce(new Error('File not found'))
    running('LeagueClient.exe')
    await start()
    expect(deps.log).toHaveBeenCalledWith('error', "Couldn't start Blitz: File not found")
  })

  it('logs a failed close once, not every check', async () => {
    deps.close.mockRejectedValue(new Error('Access denied'))
    running('Blitz.exe')
    await start()
    await poller.tick()
    await poller.tick()
    const errors = deps.log.mock.calls.filter((call) => call[0] === 'error')
    expect(errors).toHaveLength(1)
  })

  it('reports detection failures after three in a row and acts on nothing', async () => {
    vi.mocked(deps.detector.snapshot).mockRejectedValue(new Error('denied'))
    await start()
    await poller.tick()
    await poller.tick()

    expect(deps.onDetectionFailing).toHaveBeenCalledOnce()
    expect(poller.getState().detectionError).toBe('denied')
    expect(deps.launch).not.toHaveBeenCalled()
    expect(deps.close).not.toHaveBeenCalled()
  })

  it('does not overlap checks', async () => {
    await start()
    vi.mocked(deps.detector.snapshot).mockClear()
    await Promise.all([poller.tick(), poller.tick()])
    expect(vi.mocked(deps.detector.snapshot)).toHaveBeenCalledOnce()
  })

  it('polls on the configured interval', async () => {
    await start()
    vi.mocked(deps.detector.snapshot).mockClear()
    await vi.advanceTimersByTimeAsync(9000)
    expect(vi.mocked(deps.detector.snapshot)).toHaveBeenCalledTimes(3)
  })

  it('stops polling and clears running state when monitoring is paused', async () => {
    running('LeagueClient.exe')
    await start()
    poller.applySettings(makeSettings({ monitoringEnabled: false }))
    vi.mocked(deps.detector.snapshot).mockClear()
    await vi.advanceTimersByTimeAsync(10_000)

    expect(vi.mocked(deps.detector.snapshot)).not.toHaveBeenCalled()
    expect(poller.getState()).toMatchObject({ watching: false, gamesRunning: { league: false } })
    expect(messages()).toContain('Monitoring paused')
  })

  it('only publishes state when it changes', async () => {
    await start()
    deps.onStateChange.mockClear()
    await poller.tick()
    expect(deps.onStateChange).not.toHaveBeenCalled()
  })
})

describe('shouldWatch', () => {
  it('needs monitoring and at least one enabled helper', () => {
    expect(shouldWatch(makeSettings())).toBe(true)
    expect(shouldWatch(makeSettings({ monitoringEnabled: false }))).toBe(false)
    expect(shouldWatch(makeSettings({ helpers: [] }))).toBe(false)
    expect(shouldWatch(makeSettings({ helpers: [{ ...blitz, enabled: false }] }))).toBe(false)
  })
})
