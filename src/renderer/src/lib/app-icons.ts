import { useEffect, useState } from 'react'

// One request per path for the whole session. Icons rarely change while the app runs.
const cache = new Map<string, Promise<string | null>>()

function loadIcon(path: string): Promise<string | null> {
  const key = path.toLowerCase()
  let pending = cache.get(key)
  if (!pending) {
    pending = window.api.getAppIcon(path).catch(() => null)
    cache.set(key, pending)
  }
  return pending
}

/** The program's icon as a data URL; null while loading or when Windows has none. */
export function useAppIcon(path: string): string | null {
  const [icon, setIcon] = useState<{ path: string; url: string | null } | null>(null)

  useEffect(() => {
    let live = true
    void loadIcon(path).then((url) => {
      if (live) setIcon({ path, url })
    })
    return () => {
      live = false
    }
  }, [path])

  return icon?.path === path ? icon.url : null
}
