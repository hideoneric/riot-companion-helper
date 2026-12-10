import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { AppSettings, AppState, LogEntry, SettingsPatch, UpdateStatus } from '../shared/types'

/** Subscribes to a main-process event and returns the unsubscribe function. */
function listen<T>(channel: string, callback: (payload: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api = {
  getInfo: (): Promise<{ version: string }> => ipcRenderer.invoke('app:info'),

  getState: (): Promise<AppState> => ipcRenderer.invoke('state:get'),
  onStateChange: (callback: (state: AppState) => void) => listen('state:changed', callback),

  getLogs: (): Promise<LogEntry[]> => ipcRenderer.invoke('log:history'),
  onLog: (callback: (entry: LogEntry) => void) => listen('log:entry', callback),

  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch: SettingsPatch): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:update', patch),
  /** Fires when settings change outside the window, e.g. from the tray menu. */
  onSettingsChange: (callback: (settings: AppSettings) => void) =>
    listen('settings:changed', callback),

  pickApp: (): Promise<string | null> => ipcRenderer.invoke('dialog:pickApp'),
  findBlitz: (): Promise<string | null> => ipcRenderer.invoke('helpers:findBlitz'),
  listProcesses: (): Promise<string[]> => ipcRenderer.invoke('processes:list'),
  /** The program's own icon as a data URL, or null when Windows has none for it. */
  getAppIcon: (path: string): Promise<string | null> => ipcRenderer.invoke('helpers:icon', path),

  getUpdateStatus: (): Promise<UpdateStatus> => ipcRenderer.invoke('update:get'),
  checkForUpdates: (): Promise<void> => ipcRenderer.invoke('update:check'),
  installUpdate: (): void => ipcRenderer.send('update:install'),
  onUpdateStatus: (callback: (status: UpdateStatus) => void) => listen('update:status', callback),

  minimize: (): void => ipcRenderer.send('window:minimize'),
  hide: (): void => ipcRenderer.send('window:hide')
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
