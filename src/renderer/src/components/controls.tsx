import type { ReactNode } from 'react'

const ICONS = {
  minimize: <path d="M6 12h12" />,
  close: <path d="m7 7 10 10M17 7 7 17" />,
  back: <path d="m14.5 6-6 6 6 6" />,
  chevron: <path d="m9.5 6 6 6-6 6" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  folder: (
    <path d="M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2h7.4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9Z" />
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6" />
    </>
  ),
  warning: (
    <path d="M12 9.5v3.5m0 3.2h.01M10.4 4.3 3 17.5A1.8 1.8 0 0 0 4.6 20h14.8a1.8 1.8 0 0 0 1.6-2.5L13.6 4.3a1.8 1.8 0 0 0-3.2 0Z" />
  ),
  refresh: <path d="M19.5 11.5a7.5 7.5 0 1 0-2.2 5.3M19.5 5v6.5H13" />,
  trash: (
    <path d="M5 7h14M10 11v5.5M14 11v5.5M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7M9.5 7V4.5h5V7" />
  ),
  activity: <path d="M3.5 12h4l2.5-6 4 12 2.5-6h4" />
} as const

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}

/** The bolt from the app icon, used as the brand mark and the status "charge". */
export function Bolt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="150 70 212 372" aria-hidden="true">
      <path d="M296 76 156 276h124l-64 160 140-200H232l64-160Z" />
    </svg>
  )
}

export function Switch({
  checked,
  label,
  labelledBy,
  disabled,
  onChange
}: {
  checked: boolean
  /** Accessible name when no visible label is linked with labelledBy. */
  label?: string
  labelledBy?: string
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-thumb" />
    </button>
  )
}

/** A settings line: text on the left, one control on the right. */
export function Row({
  title,
  titleId,
  description,
  children
}: {
  title: ReactNode
  titleId?: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="row">
      <div className="row-text">
        <div className="row-title" id={titleId}>
          {title}
        </div>
        {description && <div className="row-description">{description}</div>}
      </div>
      <div className="row-control">{children}</div>
    </div>
  )
}

export function Section({
  id,
  title,
  aside,
  children
}: {
  id: string
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="section" aria-labelledby={id}>
      <div className="section-head">
        <h2 id={id}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
