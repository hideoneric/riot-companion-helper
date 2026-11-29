import { useId, type CSSProperties, type ReactNode } from 'react'
import { Icon } from './controls'

/** A panel that slides up over the home screen. Escape, the back button or the scrim close it. */
export function Sheet({
  title,
  level,
  closing,
  behind,
  onClose,
  children
}: {
  title: string
  /** Position in the stack, starting at 0. Each level sits a little lower. */
  level: number
  closing: boolean
  behind: boolean
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const className = ['sheet-layer', closing && 'is-closing', behind && 'is-behind']
    .filter(Boolean)
    .join(' ')

  return (
    <div
      className={className}
      style={{ '--level': level } as CSSProperties}
      inert={closing || behind}
    >
      <div className="sheet-scrim" aria-hidden="true" onClick={onClose} />
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="sheet-head">
          <button
            type="button"
            className="icon-button"
            aria-label="Back"
            title="Back (Esc)"
            data-focus-fallback
            autoFocus
            onClick={onClose}
          >
            <Icon name="back" size={18} />
          </button>
          <h2 id={titleId}>{title}</h2>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  )
}
