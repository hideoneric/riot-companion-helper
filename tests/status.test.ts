import { describe, expect, it } from 'vitest'
import { describeLamp, describeStatus } from '../src/renderer/src/lib/status'
import {
  helperImageName,
  helperLabel,
  joinNames,
  type AppSettings,
  type AppState
} from '../src/shared/types'

const blitz = {
  id: 'blitz',
  path: 'C:\\Apps\\Blitz.exe',
  processName: '',
  enabled: true,
  closeWhenIdle: true,
  gameBindings: { league: true, valorant: true, tft: true }
}

const settings = (patch: Partial<AppSettings> = {}): AppSettings => ({
  helpers: [blitz],
  monitoringEnabled: true,
  leagueEnabled: true,
  valorantEnabled: true,
  tftEnabled: true,
  pollingInterval: 3,
  launchWithWindows: false,
  startMinimized: false,
  ...patch
})

const state = (patch: Partial<AppState> = {}): AppState => ({
  watching: true,
  gamesRunning: { league: false, valorant: false, tft: false },
  helpersRunning: {},
  detectionError: null,
  ...patch
})

describe('describeStatus', () => {
  it('asks for setup when no helper exists', () => {
    expect(describeStatus(settings({ helpers: [] }), state()).tone).toBe('setup')
  })

  it('reports pause before anything else', () => {
    expect(describeStatus(settings({ monitoringEnabled: false }), state()).title).toBe('Paused')
  })

  it('describes what it is watching for', () => {
    expect(describeStatus(settings(), state())).toEqual({
      tone: 'watching',
      title: 'Watching for games',
      detail: 'Blitz opens when League, Valorant or TFT starts.'
    })
  })

  describe('while a game runs', () => {
    const poro = {
      ...blitz,
      id: 'poro',
      path: 'C:\\Apps\\Porofessor.exe',
      closeWhenIdle: false,
      gameBindings: { league: true, valorant: false, tft: false }
    }
    const league = { league: true, valorant: false, tft: false }

    it('leads with the open apps and says what happens when the game ends', () => {
      expect(
        describeStatus(settings(), state({ gamesRunning: league, helpersRunning: { blitz: true } }))
      ).toEqual({
        tone: 'live',
        title: 'Blitz is open',
        detail: 'It closes when you stop playing.'
      })
      expect(
        describeStatus(
          settings({ helpers: [blitz, poro] }),
          state({ gamesRunning: league, helpersRunning: { blitz: true, poro: true } })
        )
      ).toMatchObject({
        title: 'Blitz and Porofessor are open',
        detail: 'Blitz closes when you stop playing.'
      })
    })

    it('waits for apps that should open but are not seen yet', () => {
      expect(describeStatus(settings(), state({ gamesRunning: league }))).toMatchObject({
        title: 'Waiting for Blitz',
        detail: 'League of Legends is running.'
      })
      expect(
        describeStatus(
          settings({ helpers: [blitz, poro] }),
          state({ gamesRunning: league, helpersRunning: { blitz: true } })
        )
      ).toMatchObject({ title: 'Blitz is open', detail: 'Waiting for Porofessor.' })
    })

    it('names the game when no app opens with it', () => {
      expect(
        describeStatus(settings({ leagueEnabled: false }), state({ gamesRunning: league }))
      ).toMatchObject({
        title: 'League of Legends is running',
        detail: 'No companion app is open.'
      })
      const shortcut = { ...blitz, path: 'C:\\Apps\\Blitz.lnk' }
      expect(
        describeStatus(settings({ helpers: [shortcut] }), state({ gamesRunning: league })).title
      ).toBe('League of Legends is running')
    })
  })

  it('surfaces detection errors', () => {
    expect(describeStatus(settings(), state({ detectionError: 'denied' }))).toMatchObject({
      tone: 'error',
      detail: 'denied'
    })
  })
})

describe('helper naming', () => {
  it('derives labels and image names from the path', () => {
    expect(helperLabel(blitz)).toBe('Blitz')
    expect(helperImageName(blitz)).toBe('Blitz.exe')
    expect(helperImageName({ path: 'C:\\x\\Poro.lnk', processName: '' })).toBe('')
    expect(helperImageName({ path: 'C:\\x\\Poro.lnk', processName: 'Porofessor.exe' })).toBe(
      'Porofessor.exe'
    )
  })

  it('joins names in plain English', () => {
    expect(joinNames(['A'])).toBe('A')
    expect(joinNames(['A', 'B'], 'or')).toBe('A or B')
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B and C')
  })
})

describe('describeLamp', () => {
  const now = 10 * 60_000

  it('names the watched games in short form', () => {
    expect(describeLamp(settings(), state(), [], now)).toEqual({
      tone: 'watching',
      title: 'Watching',
      detail: 'All three games'
    })
    expect(describeLamp(settings({ tftEnabled: false }), state(), [], now).detail).toBe(
      'League and Valorant'
    )
  })

  it('shows the running game and how long it has run', () => {
    const logs = [
      {
        id: 1,
        time: now - 42 * 60_000,
        level: 'info' as const,
        message: 'League of Legends started'
      }
    ]
    const lamp = describeLamp(
      settings(),
      state({ gamesRunning: { league: true, valorant: false, tft: false } }),
      logs,
      now
    )
    expect(lamp).toEqual({ tone: 'live', title: 'League of Legends', detail: 'Running for 42 min' })
  })

  it('joins short names when more than one game runs', () => {
    const lamp = describeLamp(
      settings(),
      state({ gamesRunning: { league: true, valorant: false, tft: true } }),
      [],
      now
    )
    expect(lamp.title).toBe('League and TFT')
    expect(lamp.detail).toBe('Running')
  })

  it('says paused and set-up states plainly', () => {
    expect(describeLamp(settings({ monitoringEnabled: false }), state(), [], now).title).toBe(
      'Paused'
    )
    expect(describeLamp(settings({ helpers: [] }), state(), [], now).title).toBe('Not set up')
    expect(
      describeLamp(settings(), state({ detectionError: 'PowerShell stopped' }), [], now).title
    ).toBe("Can't see games")
  })
})
