import { EventEmitter } from 'events'
import { PassThrough } from 'stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { spawn } = vi.hoisted(() => ({ spawn: vi.fn() }))
vi.mock('child_process', () => ({ spawn }))

import { parseProcessNames, PowerShellProcessDetector } from '../src/main/process-detector'

class FakePowerShell extends EventEmitter {
  stdin = new PassThrough()
  stdout = new PassThrough()
  stderr = new PassThrough()
  exitCode: number | null = null
  kill = vi.fn(() => {
    this.exitCode = 1
    return true
  })

  /** Answers every request line with the given process names. */
  answerWith(names: string[]): void {
    this.stdin.on('data', () => this.stdout.write(`${names.join('\n')}\n<<END>>\n`))
  }
}

describe('parseProcessNames', () => {
  it('lower-cases, adds .exe and removes duplicates', () => {
    expect([
      ...parseProcessNames('LeagueClient\r\nVALORANT\r\n\r\nleagueclient\nBlitz.exe\n')
    ]).toEqual(['leagueclient.exe', 'valorant.exe', 'blitz.exe'])
  })
})

describe('PowerShellProcessDetector', () => {
  let detector: PowerShellProcessDetector

  beforeEach(() => {
    vi.clearAllMocks()
    detector = new PowerShellProcessDetector()
  })

  afterEach(() => detector.dispose())

  it('starts one hidden PowerShell and reuses it', async () => {
    const child = new FakePowerShell()
    child.answerWith(['LeagueClient', 'Blitz'])
    spawn.mockReturnValue(child)

    await expect(detector.snapshot()).resolves.toEqual(new Set(['leagueclient.exe', 'blitz.exe']))
    await detector.snapshot()

    expect(spawn).toHaveBeenCalledOnce()
    const [file, args, options] = spawn.mock.calls[0]
    expect(String(file).toLowerCase()).toMatch(/powershell\.exe$/)
    expect(args).toEqual(expect.arrayContaining(['-NoProfile', '-NonInteractive']))
    expect(options).toMatchObject({ windowsHide: true })
  })

  it('shares one request between overlapping callers', async () => {
    const child = new FakePowerShell()
    child.answerWith(['Blitz'])
    spawn.mockReturnValue(child)
    const write = vi.spyOn(child.stdin, 'write')

    await Promise.all([detector.snapshot(), detector.snapshot()])
    expect(write).toHaveBeenCalledOnce()
  })

  it('handles output split across chunks', async () => {
    const child = new FakePowerShell()
    child.stdin.on('data', () => {
      child.stdout.write('League')
      setTimeout(() => child.stdout.write('Client\n<<EN'), 1)
      setTimeout(() => child.stdout.write('D>>\n'), 2)
    })
    spawn.mockReturnValue(child)

    await expect(detector.snapshot()).resolves.toEqual(new Set(['leagueclient.exe']))
  })

  it('rejects when PowerShell exits and restarts it on the next call', async () => {
    const broken = new FakePowerShell()
    broken.stdin.on('data', () => broken.emit('exit', 1))
    const healthy = new FakePowerShell()
    healthy.answerWith(['Blitz'])
    spawn.mockReturnValueOnce(broken).mockReturnValueOnce(healthy)

    await expect(detector.snapshot()).rejects.toThrow('PowerShell exited (code 1)')
    await expect(detector.snapshot()).resolves.toEqual(new Set(['blitz.exe']))
    expect(spawn).toHaveBeenCalledTimes(2)
  })

  it('times out a request that never answers and kills the process', async () => {
    vi.useFakeTimers()
    const child = new FakePowerShell()
    spawn.mockReturnValue(child)

    const result = detector.snapshot()
    const assertion = expect(result).rejects.toThrow('timed out')
    await vi.advanceTimersByTimeAsync(10_000)
    await assertion
    expect(child.kill).toHaveBeenCalled()
    vi.useRealTimers()
  })
})
