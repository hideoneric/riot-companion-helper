import { ArrowLeft20Regular } from '@fluentui/react-icons/headless/svg/arrow-left'
import { ChevronRight20Regular } from '@fluentui/react-icons/headless/svg/chevron-right'
import { Dismiss20Regular } from '@fluentui/react-icons/headless/svg/dismiss'
import { Settings20Regular } from '@fluentui/react-icons/headless/svg/settings'
import { Subtract20Regular } from '@fluentui/react-icons/headless/svg/subtract'
import { Warning20Regular } from '@fluentui/react-icons/headless/svg/warning'
import { Window20Regular } from '@fluentui/react-icons/headless/svg/window'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { HelperConfig } from '../../../shared/types'
import { useAppIcon } from '../lib/app-icons'

// Microsoft's Fluent UI System Icons, the set Windows 11 uses, so they sit right next to Segoe UI.
// The headless per-icon imports pull in only these paths and no CSS-in-JS runtime.
// Only the title bar, rows that open a page, and warnings use one. Regular style, 20px grid.
const ICONS = {
  back: ArrowLeft20Regular,
  settings: Settings20Regular,
  minimize: Subtract20Regular,
  close: Dismiss20Regular,
  chevron: ChevronRight20Regular,
  warning: Warning20Regular
} as const

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const Glyph = ICONS[name]
  return <Glyph className="icon" style={{ width: size, height: size }} aria-hidden="true" />
}

/** The bolt from the app icon, used as the brand mark. */
export function Bolt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="150 70 212 372" aria-hidden="true">
      <path d="M296 76 156 276h124l-64 160 140-200H232l64-160Z" />
    </svg>
  )
}

/**
 * A companion app's icon. Shows the program's own icon when Windows has one, otherwise the same
 * neutral program glyph for every app.
 */
export function AppIcon({
  helper,
  size = 32
}: {
  helper: Pick<HelperConfig, 'path' | 'processName'>
  size?: number
}) {
  const icon = useAppIcon(helper.path)
  const style = { '--size': `${size}px` } as CSSProperties
  return (
    <span className={`app-icon${icon ? ' has-image' : ''}`} style={style} aria-hidden="true">
      {icon ? (
        <img src={icon} alt="" draggable={false} />
      ) : (
        <Window20Regular className="app-icon-glyph" />
      )}
    </span>
  )
}

/**
 * Text that rolls when it changes: the old words move up and out, the new ones rise in.
 * The first render shows the text as it is.
 */
export function Roll({ value }: { value: string }) {
  const [shown, setShown] = useState({ value, previous: null as string | null, turn: 0 })
  if (shown.value !== value) setShown({ value, previous: shown.value, turn: shown.turn + 1 })

  useEffect(() => {
    if (shown.turn === 0) return
    const timer = window.setTimeout(() => setShown((s) => ({ ...s, previous: null })), 320)
    return () => window.clearTimeout(timer)
  }, [shown.turn])

  return (
    <span className="roll">
      {shown.previous !== null && (
        <span key={`out-${shown.turn}`} className="roll-out" aria-hidden="true">
          {shown.previous}
        </span>
      )}
      <span key={`in-${shown.turn}`} className={shown.turn > 0 ? 'roll-in' : undefined}>
        {shown.value}
      </span>
    </span>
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

/** A row that opens another page, with a chevron on the right. */
export function LinkRow({
  title,
  description,
  onClick
}: {
  title: ReactNode
  description?: ReactNode
  onClick: () => void
}) {
  return (
    <button type="button" className="row is-link" onClick={onClick}>
      <span className="row-text">
        <span className="row-title">{title}</span>
        {description && <span className="row-description">{description}</span>}
      </span>
      <Icon name="chevron" size={16} />
    </button>
  )
}

/** A small heading over one card of rows. */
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
