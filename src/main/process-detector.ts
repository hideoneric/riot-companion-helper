import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import * as path from 'path'

export interface ProcessDetector {
  /** Lower-case image names ("blitz.exe") of every running process. */
  snapshot(): Promise<Set<string>>
  dispose(): void
}

const POWERSHELL_PATH = path.join(
  process.env.SystemRoot ?? 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
)

const END_MARKER = '<<END>>'

// Starting PowerShell costs ~300 ms of CPU, so one process stays alive and answers a request per
// line written to its stdin. It exits by itself when stdin closes (for example if this app dies).
// tasklist.exe is not used because it is blocked ("Access denied") on some machines.
const SCRIPT = [
  "$ErrorActionPreference = 'SilentlyContinue'",
  '[Console]::OutputEncoding = [Text.Encoding]::UTF8',
  'while ($null -ne [Console]::In.ReadLine()) {',
  `  [Console]::Out.Write(([Diagnostics.Process]::GetProcesses().ProcessName -join "\`n") + "\`n${END_MARKER}\`n")`,
  '  [Console]::Out.Flush()',
  '}'
].join('\n')

const REQUEST_TIMEOUT_MS = 8000

interface PendingRequest {
  resolve: (names: Set<string>) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

export class PowerShellProcessDetector implements ProcessDetector {
  private child: ChildProcessWithoutNullStreams | null = null
  private buffer = ''
  private pending: PendingRequest | null = null
  private inFlight: Promise<Set<string>> | null = null

  snapshot(): Promise<Set<string>> {
    // Callers that overlap share one request instead of queueing several.
    this.inFlight ??= this.request().finally(() => {
      this.inFlight = null
    })
    return this.inFlight
  }

  dispose(): void {
    this.fail(new Error('Process detector stopped'))
  }

  private request(): Promise<Set<string>> {
    return new Promise((resolve, reject) => {
      let child: ChildProcessWithoutNullStreams
      try {
        child = this.ensureChild()
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)))
        return
      }
      const timer = setTimeout(
        () => this.fail(new Error('Process detection timed out')),
        REQUEST_TIMEOUT_MS
      )
      this.pending = { resolve, reject, timer }
      child.stdin.write('\n')
    })
  }

  private ensureChild(): ChildProcessWithoutNullStreams {
    if (this.child) return this.child

    const child = spawn(
      POWERSHELL_PATH,
      [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        SCRIPT
      ],
      { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
    )
    this.child = child
    this.buffer = ''

    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => this.onData(chunk))
    // stderr must be drained or PowerShell can block once the pipe buffer fills.
    child.stderr.resume()
    child.stdin.on('error', () => {})
    child.on('error', (error) => this.fail(error, child))
    child.on('exit', (code) => this.fail(new Error(`PowerShell exited (code ${code})`), child))
    return child
  }

  private onData(chunk: string): void {
    this.buffer += chunk
    const end = this.buffer.indexOf(END_MARKER)
    if (end === -1) return

    const output = this.buffer.slice(0, end)
    this.buffer = this.buffer.slice(end + END_MARKER.length).replace(/^\r?\n/, '')
    const request = this.pending
    this.pending = null
    if (request) {
      clearTimeout(request.timer)
      request.resolve(parseProcessNames(output))
    }
  }

  /** Rejects the open request and drops the child, so the next snapshot starts a fresh one. */
  private fail(error: Error, source: ChildProcessWithoutNullStreams | null = this.child): void {
    if (source !== this.child) return
    const child = this.child
    this.child = null
    this.buffer = ''
    if (child && child.exitCode === null) child.kill()

    const request = this.pending
    this.pending = null
    if (request) {
      clearTimeout(request.timer)
      request.reject(error)
    }
  }
}

export function parseProcessNames(output: string): Set<string> {
  return new Set(
    output
      .split(/\r?\n/)
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean)
      .map((name) => (name.endsWith('.exe') ? name : `${name}.exe`))
  )
}
