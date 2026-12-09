import { describe, expect, it } from 'vitest'
import { describeStatus } from '../src/renderer/src/lib/status'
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
      detail: 'Blitz opens when League of Legends, Valorant or Teamfight Tactics starts.'
    })
  })

  it('describes a live game and the open apps', () => {
    const summary = describeStatus(
      settings(),
      state({
        gamesRunning: { league: true, valorant: false, tft: false },
        helpersRunning: { blitz: true }
      })
    )
    expect(summary).toMatchObject({
      tone: 'live',
      title: 'League of Legends is running',
      detail: 'Blitz is open.'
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
