import type { LogEntry } from '../../../shared/types'
import { formatDay, formatTime } from '../lib/display'

const LEVEL_TEXT = { info: '', warn: 'Warning', error: 'Error' } as const

/** The activity page: every entry, newest first, grouped by day. */
export function ActivityLog({ logs }: { logs: LogEntry[] }) {
  const days = groupByDay([...logs].reverse())

  return (
    <div className="page">
      {logs.length === 0 ? (
        <p className="empty">Nothing yet. Start a game and it shows up here.</p>
      ) : (
        days.map(({ day, entries }) => (
          <section key={day} className="section" aria-label={day}>
            <div className="section-head">
              <h2>{day}</h2>
            </div>
            <LogList logs={entries} />
          </section>
        ))
      )}
    </div>
  )
}

/** Log rows, newest first: the message and the time. */
function LogList({ logs }: { logs: LogEntry[] }) {
  return (
    <ol className="group log">
      {logs.map((entry) => (
        <li key={entry.id} className={`log-entry level-${entry.level}`}>
          <span className="log-message">
            {entry.level !== 'info' && <span className="sr-only">{LEVEL_TEXT[entry.level]}: </span>}
            {entry.message}
          </span>
          <time dateTime={new Date(entry.time).toISOString()}>{formatTime(entry.time)}</time>
        </li>
      ))}
    </ol>
  )
}

function groupByDay(entries: LogEntry[]): { day: string; entries: LogEntry[] }[] {
  const groups: { day: string; entries: LogEntry[] }[] = []
  for (const entry of entries) {
    const day = formatDay(entry.time)
    const last = groups.at(-1)
    if (last?.day === day) last.entries.push(entry)
    else groups.push({ day, entries: [entry] })
  }
  return groups
}
