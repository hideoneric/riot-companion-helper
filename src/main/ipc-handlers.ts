import { existsSync } from 'fs'
import { BrowserWindow, app, dialog, ipcMain, shell } from 'electron'
import type { AppSettings, AppState, LogEntry, SettingsPatch } from '../shared/types'
import { findBlitz } from './launcher'
import { getSettings } from './settings-store'
import { checkForUpdates, getUpdateStatus, installUpdate } from './updater'

export interface IpcContext {
  getState: () => AppState
  getLogs: () => LogEntry[]
  changeSettings: (patch: SettingsPatch) => AppSettings
  listProcesses: () => Promise<string[]>
}

export function registerIpcHandlers(ctx: IpcContext): void {
  ipcMain.handle('app:info', () => ({ version: app.getVersion() }))
  ipcMain.handle('state:get', () => ctx.getState())
  ipcMain.handle('log:history', () => ctx.getLogs())
  ipcMain.handle('settings:get', () => getSettings())
  ipcMain.handle('settings:update', (_event, patch: unknown) => {
    if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) {
      throw new Error('Settings patch must be an object')
    }
    // changeSettings validates every field, so unknown keys and bad values are dropped.
    return ctx.changeSettings(patch as SettingsPatch)
  })

  ipcMain.handle('dialog:pickApp', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Choose a companion app',
      filters: [{ name: 'Programs and shortcuts', extensions: ['exe', 'lnk'] }],
      properties: ['openFile', 'dontAddToRecent']
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })
  ipcMain.handle('helpers:findBlitz', () => findBlitz())
  ipcMain.handle('processes:list', () => ctx.listProcesses())
  ipcMain.handle('helpers:icon', async (_event, filePath: unknown) => {
    if (typeof filePath !== 'string' || !/\.(exe|lnk)$/i.test(filePath)) return null
    try {
      // 'large' is the 48px shell icon. nativeImage.createThumbnailFromPath fails for .exe and
      // .lnk files on Windows, so there is no larger size to ask for.
      const icon = await app.getFileIcon(iconSource(filePath), { size: 'large' })
      return icon.isEmpty() ? null : icon.toDataURL()
    } catch {
      // A moved or deleted program has no icon; the renderer draws its own.
      return null
    }
  })

  ipcMain.handle('update:get', () => getUpdateStatus())
  ipcMain.handle('update:check', () => checkForUpdates())
  ipcMain.on('update:install', () => installUpdate())

  ipcMain.on('window:minimize', (event) => BrowserWindow.fromWebContents(event.sender)?.minimize())
  ipcMain.on('window:hide', (event) => BrowserWindow.fromWebContents(event.sender)?.hide())
}

/**
 * The file whose icon stands for this app. Windows draws a shortcut's own icon as a blank page
 * with an arrow, so a shortcut uses its target's icon when the target exists.
 */
function iconSource(filePath: string): string {
  if (!/\.lnk$/i.test(filePath)) return filePath
  try {
    const { target } = shell.readShortcutLink(filePath)
    return target && existsSync(target) ? target : filePath
  } catch {
    return filePath
  }
}
