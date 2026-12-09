import { useState, type ReactNode } from 'react'
import { cx, seg, segBtn, sideBtn, skel, skelLg, tabBtn, tabs } from './styles'

export function StatTile({ label, value, sub, loading }: { label: string; value: ReactNode; sub?: ReactNode; loading?: boolean }) {
  return (
    <div className="py-4 px-[18px] rounded-[10px] border border-hair bg-surface min-w-0">
      <div className="text-[12px] text-fg-2">{label}</div>
      <div data-tile-value className="mt-[6px] text-[22px] font-semibold tracking-[-0.01em] tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
        {loading ? <span className={skelLg} /> : value}
      </div>
      {sub !== undefined && <div className="mt-1 text-[12px] text-fg-2">{loading ? <span className={skel} /> : sub}</div>}
    </div>
  )
}

export function SkeletonRows({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden="true">
          {Array.from({ length: cols }, (_, c) => (
            <td key={c}>
              <span className={skel} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** bStocks logos ship with a gold ring baked into the image (outer ~4–9%); zoom past it. */
const RINGED_LOGO = /bstocks/i

/** Every logo rendered as the same clean circle, whatever shape the source image is. */
const icon = 'flex-none rounded-[50%] overflow-hidden bg-surface-3'
export function AssetIcon({ src, name, size = 24 }: { src?: string | null; name: string; size?: number }) {
  const [broken, setBroken] = useState(false)
  if (!src || broken)
    return (
      <span className={cx(icon, 'inline-grid place-items-center w-6 h-6 font-semibold text-fg-2')} style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }} aria-hidden="true">
        {name.slice(0, 1).toUpperCase()}
      </span>
    )
  return (
    <span className={cx(icon, 'inline-block')} style={{ width: size, height: size }} aria-hidden="true">
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className={cx('block w-full h-full object-cover', RINGED_LOGO.test(src) && '[transform:scale(1.16)]')}
        onError={() => setBroken(true)}
      />
    </span>
  )
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className={cx(
        'inline-grid place-items-center w-7 h-7 p-0 rounded-[8px] border-0 bg-transparent cursor-pointer transition-colors',
        done ? 'text-good-text' : 'text-fg-3 hover:text-fg hover:bg-surface-2',
      )}
      onClick={async (e) => {
        e.stopPropagation()
        await navigator.clipboard.writeText(text)
        setDone(true)
        setTimeout(() => setDone(false), 1200)
      }}
      aria-label={done ? 'Copied' : `${label} ${text}`}
      title={done ? 'Copied' : label}
    >
      {done ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" /></svg>
      )}
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  variant = 'boxed',
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
  /** 'tabs' is the underline style every chart range picker uses. */
  variant?: 'boxed' | 'tabs'
}) {
  return (
    <div className={variant === 'tabs' ? tabs : seg} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={variant === 'tabs' ? tabBtn(value === o.value) : segBtn(value === o.value)}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export type TradeSide = 'buy' | 'sell'

/** The one Buy/Sell switch: fund page card and the swap dialog. */
export function SideSwitch({ value, onChange }: { value: TradeSide; onChange: (v: TradeSide) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Buy or sell">
      {(['buy', 'sell'] as const).map((side) => (
        <button key={side} type="button" role="radio" aria-checked={value === side} onClick={() => onChange(side)} className={sideBtn(side, value === side)}>
          {side === 'buy' ? 'Buy' : 'Sell'}
        </button>
      ))}
    </div>
  )
}
