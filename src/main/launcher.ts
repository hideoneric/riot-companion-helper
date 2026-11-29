import { execFile } from 'child_process'
import { existsSync } from 'fs'
import * as path from 'path'
import { shell } from 'electron'
import { fileName, isImageName, type HelperConfig } from '../shared/types'

/**
 * Starts an .exe or .lnk the way Explorer would. Shortcuts keep their own working directory
 * and arguments, and a missing file becomes a rejected promise instead of an uncaught error.
 */
export async function launchApp(target: string): Promise<void> {
  const error = await shell.openPath(target)
  if (error) throw new Error(error)
}

/**
 * Force-closes every process with this image name, including child processes.
 * Resolves true when something was closed, false when nothing matched.
 */
export function closeApp(imageName: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    execFile(
      'taskkill',
      ['/IM', imageName, '/F', '/T'],
      { windowsHide: true, timeout: 10_000 },
      (error, stdout, stderr) => {
        if (!error) return resolve(true)
        // Exit code 128: "The process ... not found."
        if ((error as NodeJS.ErrnoException & { code?: number }).code === 128) return resolve(false)
        // With /T, a child that can't be closed fails the command even when the app itself closed.
        if (String(stdout).includes('SUCCESS')) return resolve(true)
        reject(new Error(String(stderr).trim() || error.message))
      }
    )
  })
}

/**
 * Fills in the process name of shortcut helpers from the shortcut's target, so the poller can
 * tell whether they are open. Returns the same array when nothing changed.
 */
export function withShortcutTargets(helpers: HelperConfig[]): HelperConfig[] {
  let changed = false
  const next = helpers.map((helper) => {
    if (helper.processName || !/\.lnk$/i.test(helper.path)) return helper
    try {
      const target = fileName(shell.readShortcutLink(helper.path).target)
      if (!isImageName(target)) return helper
      changed = true
      return { ...helper, processName: target }
    } catch {
      // A missing or broken shortcut keeps its empty name; the window asks for one.
      return helper
    }
  })
  return changed ? next : helpers
}

/** Finds a standard Blitz install so first-time setup can offer it. */
export function findBlitz(env: NodeJS.ProcessEnv = process.env): string | null {
  const candidates = [
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs', 'Blitz', 'Blitz.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Blitz', 'Blitz.exe'),
    env.PROGRAMFILES && path.join(env.PROGRAMFILES, 'Blitz', 'Blitz.exe')
  ]
  return candidates.find((candidate) => candidate && existsSync(candidate)) || null
}
