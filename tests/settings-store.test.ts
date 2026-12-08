import { beforeEach, describe, expect, it, vi } from 'vitest'

const { files } = vi.hoisted(() => ({ files: { data: {} as Record<string, unknown> } }))

// Behaves like conf: defaults are merged under whatever the file already holds.
vi.mock('electron-store', () => ({
  default: class {
    constructor({ defaults }: { defaults: Record<string, unknown> }) {
      files.data = { ...defaults, ...files.data }
    }
    get store(): Record<string, unknown> {
      return structuredClone(files.data)
    }
    has(key: string): boolean {
      return key in files.data
    }
    delete(key: string): void {
      delete files.data[key]
    }
    set(value: Record<string, unknown>): void {
      files.data = { ...files.data, ...structuredClone(value) }
    }
  }
}))

import {
  DEFAULT_SETTINGS,
  getSettings,
  resetSettingsCacheForTests,
  sanitizeSettings,
  updateSettings
} from '../src/main/settings-store'

describe('settings store', () => {
  beforeEach(() => {
    files.data = {}
    resetSettingsCacheForTests()
  })

  it('returns defaults for a new install', () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('migrates 2.0 settings: drops empty slots and legacy keys, keeps configured helpers', () => {
    files.data = {
      blitzPath: 'C:\\Blitz\\Blitz.exe',
      themeColor: '#d9e6ff',
      pollingInterval: 2,
      helpers: [
        {
          id: 'helper-1',
          path: 'C:\\Blitz\\Blitz.exe',
          processName: 'Blitz.exe',
          displayName: '',
          detectedName: '',
          enabled: true,
          gameBindings: { league: true, valorant: false },
          showOnOverview: true
        },
        {
          id: 'helper-2',
          path: '',
          enabled: false,
          gameBindings: { league: true, valorant: false }
        }
      ]
    }

    const settings = getSettings()

    expect(settings.pollingInterval).toBe(2)
    expect(settings.helpers).toEqual([
      {
        id: 'helper-1',
        path: 'C:\\Blitz\\Blitz.exe',
        processName: 'Blitz.exe',
        enabled: true,
        closeWhenIdle: true,
        // Saved before TFT support, so TFT follows the League binding.
        gameBindings: { league: true, valorant: false, tft: true }
      }
    ])
    expect(files.data).not.toHaveProperty('blitzPath')
    expect(files.data).not.toHaveProperty('themeColor')
  })

  it('turns pre-2.0 blitzPath and porofessorPath into helpers', () => {
    files.data = {
      blitzPath: 'C:\\Blitz\\Blitz.exe',
      blitzEnabled: true,
      porofessorPath: 'C:\\Poro\\Porofessor.lnk',
      porofessorEnabled: false
    }

    const { helpers } = getSettings()

    expect(helpers).toEqual([
      expect.objectContaining({ path: 'C:\\Blitz\\Blitz.exe', enabled: true, closeWhenIdle: true }),
      expect.objectContaining({
        path: 'C:\\Poro\\Porofessor.lnk',
        enabled: false,
        closeWhenIdle: false
      })
    ])
    expect(files.data.helpers).toEqual(helpers)
    expect(files.data).not.toHaveProperty('blitzPath')
  })

  it('persists a patch in one write and returns the result', () => {
    const saved = updateSettings({ startMinimized: true })
    expect(saved.startMinimized).toBe(true)
    expect(files.data.startMinimized).toBe(true)
    resetSettingsCacheForTests()
    expect(getSettings().startMinimized).toBe(true)
  })
})

describe('sanitizeSettings', () => {
  it('rejects bad values from the renderer', () => {
    const settings = sanitizeSettings({
      pollingInterval: 0.0001,
      monitoringEnabled: 'yes',
      helpers: [
        { id: 'a', path: 'C:\\Windows\\notepad.txt' },
        { id: 'b', path: 'C:\\Apps\\Tool.exe', processName: '..\\evil.exe', extra: 1 },
        { id: 'b', path: 'C:\\Apps\\Other.lnk' }
      ]
    })

    expect(settings.pollingInterval).toBe(1)
    expect(settings.monitoringEnabled).toBe(true)
    expect(settings.helpers).toHaveLength(2)
    expect(settings.helpers[0]).toEqual({
      id: 'b',
      path: 'C:\\Apps\\Tool.exe',
      processName: '',
      enabled: true,
      closeWhenIdle: false,
      gameBindings: { league: true, valorant: true, tft: true }
    })
    // Duplicate ids get a fresh one.
    expect(settings.helpers[1].id).not.toBe('b')
  })

  it('validates closeWhenIdle and keeps the 2.0 default for settings without it', () => {
    const helpers = sanitizeSettings({
      helpers: [
        { id: 'a', path: 'C:\\a.exe' },
        { id: 'b', path: 'C:\\b.exe' },
        { id: 'c', path: 'C:\\c.exe', closeWhenIdle: true },
        { id: 'd', path: 'C:\\d.exe', closeWhenIdle: 'yes' }
      ]
    }).helpers.map((helper) => helper.closeWhenIdle)
    // Only the first slot (Blitz) used to close while idle.
    expect(helpers).toEqual([true, false, true, false])
    expect(
      sanitizeSettings({ helpers: [{ path: 'C:\\a.exe', closeWhenIdle: false }] }).helpers[0]
        .closeWhenIdle
    ).toBe(false)
  })

  it('validates the TFT switch and binding', () => {
    expect(sanitizeSettings({}).tftEnabled).toBe(true)
    expect(sanitizeSettings({ tftEnabled: false }).tftEnabled).toBe(false)
    expect(sanitizeSettings({ tftEnabled: 'no' }).tftEnabled).toBe(true)
    const helper = sanitizeSettings({
      helpers: [{ path: 'C:\\a.exe', gameBindings: { league: true, valorant: true, tft: false } }]
    }).helpers[0]
    expect(helper.gameBindings.tft).toBe(false)
    // Apps saved before TFT support follow their League binding.
    const [leagueApp, valorantApp] = sanitizeSettings({
      helpers: [
        { path: 'C:\\a.exe', gameBindings: { league: true, valorant: false } },
        { path: 'C:\\b.exe', gameBindings: { league: false, valorant: true } }
      ]
    }).helpers
    expect(leagueApp.gameBindings.tft).toBe(true)
    expect(valorantApp.gameBindings.tft).toBe(false)
  })

  it('clamps the polling interval', () => {
    expect(sanitizeSettings({ pollingInterval: 60 }).pollingInterval).toBe(10)
    expect(sanitizeSettings({ pollingInterval: Number.NaN }).pollingInterval).toBe(3)
  })

  it('keeps at most four helpers', () => {
    const helpers = Array.from({ length: 6 }, (_, i) => ({ id: `h${i}`, path: `C:\\a${i}.exe` }))
    expect(sanitizeSettings({ helpers }).helpers).toHaveLength(4)
  })
})
