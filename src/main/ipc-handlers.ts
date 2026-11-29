import { BrowserWindow, app, dialog, ipcMain } from 'electron'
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

  ipcMain.handle('update:get', () => getUpdateStatus())
  ipcMain.handle('update:check', () => checkForUpdates())
  ipcMain.on('update:install', () => installUpdate())

  ipcMain.on('window:minimize', (event) => BrowserWindow.fromWebContents(event.sender)?.minimize())
  ipcMain.on('window:hide', (event) => BrowserWindow.fromWebContents(event.sender)?.hide())
}
