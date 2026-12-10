import { MAX_HELPERS, type AppSettings } from '../../../shared/types'

/** What the window shows. One page at a time; the title bar's back arrow goes up one level. */
export type View =
  | { kind: 'now' }
  | { kind: 'add' }
  | { kind: 'helper'; id: string }
  | { kind: 'activity' }
  | { kind: 'settings' }

/** Stable key for a view. */
export function viewKey(view: View): string {
  return view.kind === 'helper' ? `helper:${view.id}` : view.kind
}

/** Where the back arrow leads, or null on the home page. */
export function parentView(view: View): View | null {
  if (view.kind === 'now') return null
  if (view.kind === 'activity') return { kind: 'settings' }
  return { kind: 'now' }
}

/** The view to show: a removed app's page, or Add once the list is full, falls back to home. */
export function resolveView(view: View, settings: AppSettings): View {
  if (view.kind === 'helper' && !settings.helpers.some((helper) => helper.id === view.id)) {
    return { kind: 'now' }
  }
  if (view.kind === 'add' && settings.helpers.length >= MAX_HELPERS) return { kind: 'now' }
  return view
}

/** True when a key press belongs to a text field rather than to a shortcut. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  )
}
