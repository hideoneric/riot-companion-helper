import { BrowserWindow, Menu, app, nativeTheme, shell } from 'electron'
import * as path from 'path'
import { GAMES, joinNames, type AppSettings, type LogEntry, type LogLevel } from '../shared/types'
import { registerIpcHandlers } from './ipc-handlers'
import { closeApp, launchApp, withShortcutTargets } from './launcher'
import { Poller } from './poller'
import { PowerShellProcessDetector } from './process-detector'
import { getSettings, updateSettings } from './settings-store'
import { setLaunchWithWindows } from './startup'
import { createTray, type AppTray } from './tray'
import { initUpdater, installWhenIdle } from './updater'

const MAX_LOG_ENTRIES = 200
/** The renderer's window colour (--canvas in app.css), so resizing never flashes. */
const WINDOW_BACKGROUND = '#1c1d20'

app.setName('Riot Companion Helper')

// A second launch only brings the running instance to the front.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  run()
}

function run(): void {
  const detector = new PowerShellProcessDetector()
  const logs: LogEntry[] = []
  let nextLogId = 1
  let mainWindow: BrowserWindow | null = null
  let tray: AppTray | null = null
  let quitting = false

  const send = (channel: string, payload: unknown): void => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload)
  }

  const log = (level: LogLevel, message: string): void => {
    const entry: LogEntry = { id: nextLogId++, time: Date.now(), level, message }
    logs.push(entry)
    if (logs.length > MAX_LOG_ENTRIES) logs.shift()
    send('log:entry', entry)
  }

  const poller = new Poller(
    {
      detector,
      launch: launchApp,
      close: closeApp,
      log,
      onStateChange: (state) => {
        send('state:changed', state)
        refreshTray()
        // A downloaded update installs as soon as no game is running.
        installWhenIdle()
      },
      onDetectionFailing: () =>
        tray?.notify(app.getName(), "Can't read running processes. Open the app for details.")
    },
    getSettings()
  )

  function refreshTray(): void {
    if (!tray) return
    const settings = getSettings()
    tray.update(settings.monitoringEnabled, statusText(settings))
  }

  function statusText(settings: AppSettings): string {
    const state = poller.getState()
    if (settings.helpers.length === 0) return 'Not set up'
    if (!settings.monitoringEnabled) return 'Paused'
    if (!state.watching) return 'All companion apps are off'
    if (state.detectionError) return "Can't read running processes"
    const running = GAMES.filter((game) => state.gamesRunning[game.id]).map((game) => game.name)
    return running.length ? `${joinNames(running)} running` : 'Watching for games'
  }

  function changeSettings(patch: Partial<AppSettings>): AppSettings {
    const previous = getSettings()
    const next = updateSettings(
      patch.helpers ? { ...patch, helpers: withShortcutTargets(patch.helpers) } : patch
    )
    if (previous.launchWithWindows !== next.launchWithWindows) syncLoginItem(next)
    poller.applySettings(next)
    refreshTray()
    return next
  }

  function showWindow(): void {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }

  function createWindow(startHidden: boolean): BrowserWindow {
    const win = new BrowserWindow({
      width: 520,
      height: 600,
      minWidth: 420,
      minHeight: 460,
      show: false,
      frame: false,
      title: app.getName(),
      backgroundColor: WINDOW_BACKGROUND,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false
      }
    })

    win.once('ready-to-show', () => {
      if (!startHidden) win.show()
    })

    // The renderer is local and trusted; links open in the browser and navigation is blocked.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://')) void shell.openExternal(url)
      return { action: 'deny' }
    })
    win.webContents.on('will-navigate', (event) => event.preventDefault())

    const devServer = process.env['ELECTRON_RENDERER_URL']
    if (!app.isPackaged && devServer) void win.loadURL(devServer)
    else void win.loadFile(path.join(__dirname, '../renderer/index.html'))

    // Closing hides to the tray; Quit in the tray menu exits.
    win.on('close', (event) => {
      if (quitting) return
      event.preventDefault()
      win.hide()
    })

    return win
  }

  app.on('second-instance', showWindow)

  app.on('before-quit', () => {
    quitting = true
    poller.stop()
    detector.dispose()
  })

  // Windows only hide, so this fires only while quitting. Without a handler Electron would quit
  // on its own; the tray app decides that itself.
  app.on('window-all-closed', () => {})

  void app.whenReady().then(() => {
    app.setAppUserModelId('com.riotcompanionhelper.app')
    // The window is dark only, so native menus, dialogs and the file picker are dark too.
    nativeTheme.themeSource = 'dark'
    Menu.setApplicationMenu(null)

    // Shortcuts saved before 2.1 have no process name yet.
    const helpers = withShortcutTargets(getSettings().helpers)
    if (helpers !== getSettings().helpers) poller.applySettings(updateSettings({ helpers }))
    const settings = getSettings()
    syncLoginItem(settings)

    registerIpcHandlers({
      getState: () => poller.getState(),
      getLogs: () => logs,
      changeSettings,
      listProcesses: async () => [...(await detector.snapshot())].sort()
    })

    tray = createTray({
      iconPath: app.isPackaged
        ? path.join(process.resourcesPath, 'icon.ico')
        : path.join(__dirname, '../../resources/icon.ico'),
      onOpen: showWindow,
      onToggleMonitoring: () => {
        const next = changeSettings({ monitoringEnabled: !getSettings().monitoringEnabled })
        send('settings:changed', next)
      }
    })
    refreshTray()

    mainWindow = createWindow(settings.startMinimized)
    poller.start()

    if (app.isPackaged) {
      void initUpdater({
        onStatus: (status) => send('update:status', status),
        // While the poller isn't watching it can't tell whether a game runs, so the update
        // waits until the app quits.
        isBusy: () => poller.anyGameRunning || !poller.getState().watching
      })
    }
  })
}

function syncLoginItem(settings: AppSettings): void {
  // In development this would register electron.exe to start with Windows.
  if (!app.isPackaged) return
  try {
    setLaunchWithWindows(settings.launchWithWindows)
  } catch (error) {
    console.error('Failed to update Windows startup registration:', error)
  }
}
