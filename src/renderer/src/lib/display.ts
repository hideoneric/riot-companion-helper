import type { UpdateStatus } from '../../../shared/types'

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

export function formatTime(epochMs: number): string {
  return timeFormat.format(epochMs)
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
})

/** "Today", "Yesterday" or a date such as "Monday 7 December". */
export function formatDay(epochMs: number, now = Date.now()): string {
  const startOfDay = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0)
  const days = Math.round((startOfDay(now) - startOfDay(epochMs)) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return dayFormat.format(epochMs)
}

export function updateText(update: UpdateStatus, requested: boolean): string {
  switch (update.status) {
    case 'checking':
      return 'Checking for updates…'
    case 'downloading':
      return `Downloading version ${update.version}, ${update.progress}% done`
    case 'ready':
      return `Version ${update.version} is ready. It installs when no game is running.`
    case 'not-available':
      return requested ? "You're on the latest version." : 'Updates download on their own.'
    case 'error':
      return `Couldn't check for updates: ${update.message}`
    default:
      return 'Updates download on their own.'
  }
}
