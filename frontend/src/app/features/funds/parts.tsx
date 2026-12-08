import { useState } from 'react'
import { AssetIcon } from '../../components/ui/bits'
import { cx } from '../../components/ui/styles'
import type { FundMove, FundTop } from './api'
import { pctOf, shortDate } from './format'

/** Allocation colours (src/app/tailwind.css): fixed order, slot n is the n-th biggest holding. */
const SLOTS = 7
const slot = (i: number) => (i < SLOTS ? `var(--alloc-${i + 1})` : 'var(--alloc-rest)')
const REST = '__rest'

const MOVE_LABEL: Record<FundMove['kind'], string> = { new: 'Opened', exit: 'Closed', add: 'Bought', trim: 'Sold' }

/**
 * Part-to-whole bar of a basket: the biggest `show` holdings in fixed colour slots, the rest folded
 * into one grey "Others" segment, a 2px surface gap between segments. Hovering a segment or legend
 * entry, or passing `active` (a holding hovered elsewhere, e.g. its table row), highlights that
 * holding's segment and dims the rest; a holding inside "Others" lights up "Others". The legend
 * repeats names and weights, so colour is never the only key.
 */
export function AllocationBar({
  items,
  total = items.length,
  show = 5,
  legend = true,
  tall = false,
  active = null,
  onActive,
}: {
  items: Pick<FundTop, 'ticker' | 'weight'>[]
  /** How many holdings the basket has in all (items may be just the top few). */
  total?: number
  show?: number
  legend?: boolean
  tall?: boolean
  /** Ticker hovered outside the bar. */
  active?: string | null
  onActive?: (ticker: string | null) => void
}) {
  const [hover, setHover] = useState<string | null>(null)
  const shown = items.slice(0, Math.min(show, SLOTS))
  const rest = Math.max(0, 1 - shown.reduce((a, h) => a + h.weight, 0))
  const segs = [
    ...shown.map((h, i) => ({ key: h.ticker, label: h.ticker, weight: h.weight, color: slot(i) })),
    ...(rest > 0.0005 ? [{ key: REST, label: `Others (${total - shown.length})`, weight: rest, color: slot(SLOTS) }] : []),
  ]

  const focus = hover ?? active
  const lit = focus === null ? null : segs.some((s) => s.key === focus) ? focus : items.some((h) => h.ticker === focus) ? REST : null
  // Inside "Others", name the holding itself.
  const restNote = lit === REST && focus !== REST ? items.find((h) => h.ticker === focus) : undefined
  const enter = (key: string) => {
    setHover(key)
    onActive?.(key === REST ? null : key)
  }
  const leave = () => {
    setHover(null)
    onActive?.(null)
  }
  const dim = (key: string) => lit !== null && lit !== key

  return (
    <div className="grid gap-2 min-w-0">
      <div className={cx('flex gap-[2px] w-full', tall ? 'h-3' : 'h-2')} role="img" aria-label={segs.map((s) => `${s.label} ${pctOf(s.weight)}`).join(', ')}>
        {segs.map((s, i) => (
          <span
            key={s.key}
            onPointerEnter={() => enter(s.key)}
            onPointerLeave={leave}
            className={cx(
              'group/seg relative min-w-[3px] h-full transition-opacity duration-150',
              i === 0 && 'rounded-l-[4px]',
              i === segs.length - 1 && 'rounded-r-[4px]',
              dim(s.key) && 'opacity-25',
              lit === s.key && 'outline-2 outline-offset-2 outline-fg-2 outline-solid z-[1]',
            )}
            style={{ flex: `${s.weight} 1 0`, background: s.color }}
          >
            {/* Taller invisible hit area so thin bars are easy to hover. */}
            <span className="absolute -inset-y-2 inset-x-0" aria-hidden="true" />
            <span
              className={cx(
                'pointer-events-none absolute z-10 bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 whitespace-nowrap py-1 px-2 rounded-[6px] border border-hair bg-surface-2 text-[12px] text-fg shadow-[0_4px_16px_var(--shadow,rgba(0,0,0,0.3))] group-hover/seg:block',
                lit === s.key ? 'block' : 'hidden',
              )}
            >
              {restNote ? (
                <>
                  {restNote.ticker} <b className="tabular-nums">{pctOf(restNote.weight)}</b> <span className="text-fg-2">in {s.label}</span>
                </>
              ) : (
                <>
                  {s.label} <b className="tabular-nums">{pctOf(s.weight)}</b>
                </>
              )}
            </span>
          </span>
        ))}
      </div>
      {legend && (
        <ul className="m-0 p-0 list-none flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-fg-2">
          {segs.map((s) => (
            <li
              key={s.key}
              onPointerEnter={() => enter(s.key)}
              onPointerLeave={leave}
              className={cx('inline-flex items-center gap-[6px] whitespace-nowrap transition-opacity duration-150', dim(s.key) && 'opacity-40')}
            >
              <span className="w-2 h-2 rounded-[2px] flex-none" style={{ background: s.color }} aria-hidden="true" />
              <span className="text-fg">{s.label}</span>
              <span className="tabular-nums">{pctOf(s.weight, 0)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A row of overlapping token logos. */
export function LogoStack({ items, max = 5 }: { items: FundTop[]; max?: number }) {
  return (
    <span className="inline-flex items-center" aria-hidden="true">
      {items.slice(0, max).map((h, i) => (
        <span key={h.ticker} className={cx('rounded-full ring-2 ring-surface', i > 0 && '-ml-[6px]')}>
          <AssetIcon src={h.icon} name={h.ticker} size={22} />
        </span>
      ))}
    </span>
  )
}

/** "ARKK bought TSLA" style line for a fund's move. */
export function MoveLine({ m, showFund = true }: { m: FundMove; showFund?: boolean }) {
  const tone = m.kind === 'add' || m.kind === 'new' ? 'text-good-text' : 'text-bad-text'
  return (
    <span className="inline-flex items-baseline gap-[6px] min-w-0">
      <span className={cx('text-[11px] font-medium uppercase tracking-[0.04em]', tone)}>{MOVE_LABEL[m.kind]}</span>
      <span className="font-medium text-fg">{m.ticker}</span>
      {showFund && <span className="text-fg-3 text-[12px]">{m.fund}</span>}
      <span className="text-fg-3 text-[12px]">{shortDate(m.date)}</span>
    </span>
  )
}
