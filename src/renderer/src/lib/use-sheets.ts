import { useCallback, useEffect, useRef, useState } from 'react'

export type SheetSpec = { kind: 'settings' } | { kind: 'activity' } | { kind: 'helper'; id: string }

export interface SheetEntry {
  key: number
  spec: SheetSpec
  /** True while the close animation runs; the sheet is removed afterwards. */
  closing: boolean
}

/** Matches the sheet-out animation in app.css. */
const CLOSE_MS = 220

export interface Sheets {
  items: SheetEntry[]
  /** Number of sheets that are open and not closing. */
  depth: number
  open: (spec: SheetSpec) => void
  closeTop: () => void
}

/** A stack of sheets over the home screen. Closing returns focus to whatever opened the sheet. */
export function useSheets(): Sheets {
  const [items, setItems] = useState<SheetEntry[]>([])
  const itemsRef = useRef(items)
  const openers = useRef(new Map<number, HTMLElement | null>())
  const nextKey = useRef(1)

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  const open = useCallback((spec: SheetSpec) => {
    const key = nextKey.current++
    const active = document.activeElement
    openers.current.set(key, active instanceof HTMLElement ? active : null)
    setItems((previous) => [...previous, { key, spec, closing: false }])
  }, [])

  const closeTop = useCallback(() => {
    const top = itemsRef.current.findLast((item) => !item.closing)
    if (!top) return
    setItems((previous) =>
      previous.map((item) => (item.key === top.key ? { ...item, closing: true } : item))
    )
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(
      () => {
        setItems((previous) => previous.filter((item) => item.key !== top.key))
        const opener = openers.current.get(top.key)
        openers.current.delete(top.key)
        if (opener?.isConnected) opener.focus()
        else {
          // The opener is gone (e.g. a removed app). Focus the nearest layer that is still active.
          const fallbacks = document.querySelectorAll<HTMLElement>('[data-focus-fallback]')
          ;[...fallbacks]
            .filter((element) => !element.closest('[inert]'))
            .at(-1)
            ?.focus()
        }
      },
      reduced ? 0 : CLOSE_MS
    )
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (itemsRef.current.some((item) => !item.closing)) {
        event.preventDefault()
        closeTop()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeTop])

  return { items, depth: items.filter((item) => !item.closing).length, open, closeTop }
}
