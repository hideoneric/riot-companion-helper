import type { CSSProperties } from 'react'
import type { LogEntry } from '../../../shared/types'
import { formatTime } from '../lib/display'
import { Icon } from './controls'

const LEVEL_TEXT = { info: '', warn: 'Warning', error: 'Error' } as const

/** Every log entry, newest first. Only the first few rows animate in. */
export function ActivityLog({ logs }: { logs: LogEntry[] }) {
  if (logs.length === 0) {
    return (
      <div className="empty">
        <Icon name="activity" size={22} />
        <p>Nothing has happened yet.</p>
        <p className="empty-hint">
          When a game starts or stops, the apps that open and close show up here.
        </p>
      </div>
    )
  }

  return (
    <ol className="log" aria-label="Activity, newest first">
      {[...logs].reverse().map((entry, index) => (
        <li
          key={entry.id}
          className={`log-entry level-${entry.level}`}
          style={{ '--i': Math.min(index, 8) } as CSSProperties}
        >
          <time dateTime={new Date(entry.time).toISOString()}>{formatTime(entry.time)}</time>
          <span className="log-message">
            {entry.level !== 'info' && (
              <span className="log-level">
                <Icon name="warning" size={13} />
                <span className="sr-only">{LEVEL_TEXT[entry.level]}: </span>
              </span>
            )}
            {entry.message}
          </span>
        </li>
      ))}
    </ol>
  )
}
