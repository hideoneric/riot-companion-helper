import type { UpdateStatus } from '../shared/types'

type AutoUpdater = (typeof import('electron-updater'))['autoUpdater']

interface UpdaterOptions {
  onStatus: (status: UpdateStatus) => void
  /** Installing restarts the app, so it waits until this returns false. */
  isBusy: () => boolean
}

const RECHECK_INTERVAL_MS = 6 * 60 * 60 * 1000

let updater: AutoUpdater | null = null
let options: UpdaterOptions | null = null
let status: UpdateStatus = { status: 'idle' }
let checking = false
let installing = false

export function getUpdateStatus(): UpdateStatus {
  return status
}

/** Starts background update checks. Only call this in packaged builds. */
export async function initUpdater(opts: UpdaterOptions): Promise<void> {
  if (updater) return
  options = opts
  // Loaded lazily: electron-updater is large and not needed for the first paint.
  const { autoUpdater } = await import('electron-updater')
  updater = autoUpdater
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => setStatus({ status: 'checking' }))
  autoUpdater.on('update-not-available', () => {
    checking = false
    setStatus({ status: 'not-available' })
  })
  autoUpdater.on('download-progress', (p) => {
    const version = 'version' in status ? status.version : ''
    setStatus({ status: 'downloading', version, progress: Math.round(p.percent) })
  })
  autoUpdater.on('update-available', (info) =>
    setStatus({ status: 'downloading', version: info.version, progress: 0 })
  )
  autoUpdater.on('update-downloaded', (info) => {
    checking = false
    setStatus({ status: 'ready', version: info.version })
    installWhenIdle()
  })
  autoUpdater.on('error', (error) => {
    checking = false
    setStatus({ status: 'error', message: error.message })
  })

  setTimeout(() => void checkForUpdates(), 5000)
  setInterval(() => void checkForUpdates(), RECHECK_INTERVAL_MS).unref()
}

export async function checkForUpdates(): Promise<void> {
  if (!updater) {
    setStatus({ status: 'not-available' })
    return
  }
  if (checking || status.status === 'ready') return
  checking = true
  try {
    await updater.checkForUpdates()
  } catch (error) {
    checking = false
    setStatus({ status: 'error', message: (error as Error).message })
  }
}

/** Restarts into a downloaded update now. */
export function installUpdate(): void {
  if (!updater || status.status !== 'ready' || installing) return
  installing = true
  updater.quitAndInstall(true, true)
}

/** Installs a downloaded update once no game is running. Call again whenever games stop. */
export function installWhenIdle(): void {
  if (status.status === 'ready' && options && !options.isBusy()) installUpdate()
}

function setStatus(next: UpdateStatus): void {
  status = next
  options?.onStatus(next)
}
