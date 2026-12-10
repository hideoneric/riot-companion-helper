import { describe, expect, it } from 'vitest'
import { appStartedAt, gameStartedAt, runningFor } from '../src/renderer/src/lib/session'
import type { LogEntry } from '../src/shared/types'

const entry = (id: number, time: number, message: string): LogEntry => ({
  id,
  time,
  level: 'info',
  message
})

describe('appStartedAt', () => {
  it('returns the time of the latest start', () => {
    const logs = [
      entry(1, 100, 'Started Blitz'),
      entry(2, 200, 'Closed Blitz'),
      entry(3, 300, 'Started Blitz'),
      entry(4, 310, 'Started Porofessor')
    ]
    expect(appStartedAt(logs, 'Blitz')).toBe(300)
  })

  it('returns null when the app closed after its last start', () => {
    const logs = [entry(1, 100, 'Started Blitz'), entry(2, 200, 'Closed Blitz')]
    expect(appStartedAt(logs, 'Blitz')).toBeNull()
  })

  it('returns null when the log has no start', () => {
    expect(appStartedAt([entry(1, 100, 'Started Porofessor')], 'Blitz')).toBeNull()
  })
})

describe('gameStartedAt', () => {
  const league = { name: 'League of Legends' }

  it('returns the time of the latest start', () => {
    const logs = [
      entry(1, 100, 'League of Legends started'),
      entry(2, 200, 'League of Legends closed'),
      entry(3, 300, 'League of Legends started'),
      entry(4, 310, 'Started Blitz')
    ]
    expect(gameStartedAt(logs, league)).toBe(300)
  })

  it('returns null when the game closed after its last start', () => {
    const logs = [
      entry(1, 100, 'League of Legends started'),
      entry(2, 200, 'League of Legends closed')
    ]
    expect(gameStartedAt(logs, league)).toBeNull()
  })

  it('ignores other games and returns null when the start is gone from the log', () => {
    expect(gameStartedAt([entry(1, 100, 'Valorant started')], league)).toBeNull()
    expect(gameStartedAt([], league)).toBeNull()
  })
})

describe('runningFor', () => {
  it('reads naturally at each scale', () => {
    expect(runningFor(20_000)).toBe('Started just now')
    expect(runningFor(-5_000)).toBe('Started just now')
    expect(runningFor(12 * 60_000)).toBe('Running for 12 min')
    expect(runningFor(65 * 60_000)).toBe('Running for 1 h 05 min')
  })
})
