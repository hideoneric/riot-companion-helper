import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { execFile, openPath } = vi.hoisted(() => ({ execFile: vi.fn(), openPath: vi.fn() }))
vi.mock('child_process', () => ({ execFile }))
vi.mock('electron', () => ({ shell: { openPath } }))

import { closeApp, findBlitz, launchApp } from '../src/main/launcher'

type ExecCallback = (
  error: (Error & { code?: number }) | null,
  stdout: string,
  stderr: string
) => void

function taskkillResult(code: number | null, stderr = '', stdout = ''): void {
  execFile.mockImplementationOnce((_file, _args, _options, callback: ExecCallback) => {
    const error = code === null ? null : Object.assign(new Error('failed'), { code })
    callback(error, stdout, stderr)
  })
}

describe('launchApp', () => {
  beforeEach(() => vi.clearAllMocks())

  it('opens the file through the shell', async () => {
    openPath.mockResolvedValue('')
    await launchApp('C:\\Apps\\Porofessor.lnk')
    expect(openPath).toHaveBeenCalledWith('C:\\Apps\\Porofessor.lnk')
  })

  it('rejects with the shell error instead of crashing', async () => {
    openPath.mockResolvedValue('Failed to open path')
    await expect(launchApp('C:\\missing.exe')).rejects.toThrow('Failed to open path')
  })
})

describe('closeApp', () => {
  beforeEach(() => vi.clearAllMocks())

  it('force-closes the whole process tree by image name', async () => {
    taskkillResult(null)
    await expect(closeApp('Blitz.exe')).resolves.toBe(true)
    expect(execFile).toHaveBeenCalledWith(
      'taskkill',
      ['/IM', 'Blitz.exe', '/F', '/T'],
      expect.objectContaining({ windowsHide: true }),
      expect.any(Function)
    )
  })

  it('resolves false when nothing was running', async () => {
    taskkillResult(128, 'ERROR: The process "Blitz.exe" not found.')
    await expect(closeApp('Blitz.exe')).resolves.toBe(false)
  })

  it('resolves true when the app closed but a child process did not', async () => {
    taskkillResult(
      255,
      'ERROR: Access is denied.',
      'SUCCESS: The process with PID 10 has been terminated.'
    )
    await expect(closeApp('Blitz.exe')).resolves.toBe(true)
  })

  it('rejects with taskkill output on other failures', async () => {
    taskkillResult(1, 'ERROR: Access is denied.')
    await expect(closeApp('Blitz.exe')).rejects.toThrow('Access is denied')
  })
})

describe('findBlitz', () => {
  it('finds the per-user install under Programs', () => {
    const root = mkdtempSync(join(tmpdir(), 'rch-'))
    try {
      const dir = join(root, 'Programs', 'Blitz')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'Blitz.exe'), '')
      expect(findBlitz({ LOCALAPPDATA: root })).toBe(join(dir, 'Blitz.exe'))
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('returns null when Blitz is not installed', () => {
    expect(findBlitz({ LOCALAPPDATA: join(tmpdir(), 'does-not-exist') })).toBeNull()
  })
})
