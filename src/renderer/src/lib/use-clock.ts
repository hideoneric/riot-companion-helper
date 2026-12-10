import { useEffect, useState } from 'react'

/** Current time, refreshed every 15 seconds so "Running for" and "Opening" stay fresh. */
export function useClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}
