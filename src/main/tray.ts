import { Menu, Tray, app, nativeImage } from 'electron'

interface TrayOptions {
  iconPath: string
  onOpen: () => void
  onToggleMonitoring: () => void
}

export interface AppTray {
  /** Rebuilds the menu and tooltip, e.g. after monitoring was toggled anywhere. */
  update: (monitoring: boolean, status: string) => void
  notify: (title: string, content: string) => void
  destroy: () => void
}

export function createTray({ iconPath, onOpen, onToggleMonitoring }: TrayOptions): AppTray {
  const tray = new Tray(nativeImage.createFromPath(iconPath))
  tray.on('click', onOpen)

  return {
    update(monitoring, status) {
      tray.setToolTip(`${app.getName()}\n${status}`)
      tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: `Open ${app.getName()}`, click: onOpen },
          { label: status, enabled: false },
          { type: 'separator' },
          {
            label: monitoring ? 'Pause monitoring' : 'Resume monitoring',
            click: onToggleMonitoring
          },
          { type: 'separator' },
          { label: 'Quit', click: () => app.quit() }
        ])
      )
    },
    notify(title, content) {
      tray.displayBalloon({ title, content, iconType: 'warning' })
    },
    destroy() {
      tray.destroy()
    }
  }
}
