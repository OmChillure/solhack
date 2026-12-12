import { useEffect, useId, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { cx } from '../../components/ui/styles'
import { usdCompact } from '../../lib/format'

export type Period = { key: string; label: string; long: string }

const usd = (v: number) =>
  Math.abs(v) >= 1e6 ? usdCompact(v) : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * The portfolio's headline card: net worth with a period menu beside the label, the change over
 * that period, the wallet actions top right, and the value over time as a soft area running to
 * the card's edges (no axes; hover for the value on a day).
 */
export function NetWorthCard<P extends string>({
  total,
  series,
  periods,
  period,
  onPeriod,
  periodWords,
  actions,
  loading,
  empty,
  pnl,
}: {
  total: number
  series: [number, number][]
  periods: readonly { key: P; label: string; long: string }[]
  period: P
  onPeriod: (p: P) => void
  periodWords: string
  actions: ReactNode
  loading?: boolean
  /** Shown in place of the change and chart when the wallet holds nothing. */
  empty?: ReactNode
  /** All-time profit or loss from the wallet's trades; null when it couldn't be worked out. */
  pnl?: { realized: number; unrealized: number } | null
}) {
  const first = series[0]?.[1]
  const change = first && series.length > 1 ? { usd: total - first, pct: (total / first - 1) * 100 } : null
  const up = !change || change.usd >= -0.005
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover != null ? series[hover] : null

  return (
    <>
    <section className="rounded-[20px] border border-hair bg-surface" aria-label="Net worth">
      <div className="flex flex-wrap items-start justify-between gap-4 p-6 max-phone:p-4">
        <div className="grid gap-2 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-medium text-fg-2">Net worth</span>
          </div>
          <span className="text-[46px] leading-none font-semibold tracking-[-0.035em] tabular-nums max-phone:text-[36px]">{usd(shown ? shown[1] : total)}</span>
          {empty ? (
            empty
          ) : shown ? (
            <span className="text-[14px] text-fg-3 tabular-nums">
              {new Date(shown[0]).toLocaleString('en-US', period === '1' ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          ) : change ? (
            <span className={cx('inline-flex items-center gap-[6px] text-[15px] font-medium tabular-nums', up ? 'text-good-text' : 'text-bad-text')}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className={up ? '' : 'rotate-180'}>
                <path d="M5 1.5 9 8H1z" fill="currentColor" />
              </svg>
              {usd(Math.abs(change.usd))} ({Math.abs(change.pct).toFixed(2)}%)
              <span className="font-normal text-fg-3">{periodWords}</span>
            </span>
          ) : (
            <span className="text-[14px] text-fg-3">{loading ? ' ' : '—'}</span>
          )}
        </div>
        <div className="flex gap-2">{actions}</div>
      </div>
      {!empty && pnl && <PnlStrip pnl={pnl} total={total} />}
    </section>
    {!empty && (
      <section className="relative rounded-[20px] border border-hair bg-surface" aria-label="Net worth over time">
        <div className="flex justify-end px-5 pt-4 max-phone:px-4">
          <PeriodMenu periods={periods} value={period} onChange={(p) => (onPeriod(p), setHover(null))} />
        </div>
        <div className="overflow-hidden rounded-b-[19px]">
          <Area series={series} up={up} onHover={setHover} loading={loading} />
        </div>
      </section>
    )}
    </>
  )
}

/** All-time PnL: the total, up or down, with what's still held and what's been sold. */
function PnlStrip({ pnl, total }: { pnl: { realized: number; unrealized: number }; total: number }) {
  const all = pnl.realized + pnl.unrealized
  // Return on what the current holdings cost.
  const cost = total - pnl.unrealized
  const pct = cost > 0 ? (all / cost) * 100 : null
  const Item = ({ label, v, big }: { label: string; v: number; big?: boolean }) => {
    const up = v >= -0.005
    return (
      <div className="grid gap-1 min-w-0">
        <span className="text-[13px] text-fg-3">{label}</span>
        <span className={cx('inline-flex items-center gap-[6px] font-semibold tabular-nums', big ? 'text-[20px]' : 'text-[16px]', up ? 'text-good-text' : 'text-bad-text')}>
          <svg width={big ? 11 : 9} height={big ? 11 : 9} viewBox="0 0 10 10" aria-hidden="true" className={up ? '' : 'rotate-180'}>
            <path d="M5 1.5 9 8H1z" fill="currentColor" />
          </svg>
          {up ? '+' : '−'}
          {usd(Math.abs(v))}
          {big && pct != null && <span className="text-[14px] font-medium">({up ? '+' : '−'}{Math.abs(pct).toFixed(2)}%)</span>}
        </span>
      </div>
    )
  }
  return (
    <div className="grid grid-cols-[auto_auto_auto] justify-start gap-x-10 gap-y-3 px-6 py-4 border-t border-hair max-phone:px-4 max-phone:grid-cols-2 max-phone:gap-x-6">
      <div className="max-phone:col-span-2">
        <Item label="Profit and loss, all time" v={all} big />
      </div>
      <Item label="On what you hold" v={pnl.unrealized} />
      <Item label="From sales" v={pnl.realized} />
    </div>
  )
}

function PeriodMenu<P extends string>({ periods, value, onChange }: { periods: readonly { key: P; label: string; long: string }[]; value: P; onChange: (p: P) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  const cur = periods.find((p) => p.key === value)
  return (
    <span ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Period: ${cur?.long}`}
        onClick={() => setOpen((o) => !o)}
        className={cx('inline-flex items-center gap-1 h-7 px-[10px] rounded-full border-0 text-[13px] font-medium tabular-nums cursor-pointer', open ? 'bg-surface-3 text-fg' : 'bg-surface-2 text-fg-2 hover:text-fg')}
      >
        {cur?.label}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={cx('transition-transform duration-200', open && 'rotate-180')} aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div role="listbox" aria-label="Period" className="absolute right-0 top-9 z-10 w-[168px] p-[6px] rounded-[12px] border border-hair bg-surface shadow-[0_12px_32px_rgba(0,0,0,0.10)] animate-fade">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              role="option"
              aria-selected={p.key === value}
              onClick={() => (onChange(p.key), setOpen(false))}
              className={cx('flex items-center justify-between w-full h-9 px-[10px] rounded-[8px] border-0 text-[14px] text-left cursor-pointer', p.key === value ? 'bg-surface-2 text-fg font-medium' : 'bg-transparent text-fg-2 hover:bg-surface-2 hover:text-fg')}
            >
              <span className="capitalize">{p.long}</span>
              <span className="text-[12px] text-fg-3 tabular-nums">{p.label}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  )
}

const W = 1000
const H = 220

/** A smooth area from the series, edge to edge, with a hover line and dot. */
function Area({ series, up, onHover, loading }: { series: [number, number][]; up: boolean; onHover: (i: number | null) => void; loading?: boolean }) {
  const id = useId()
  const [hi, setHi] = useState<number | null>(null)
  const color = up ? 'var(--good)' : 'var(--bad)'

  const geo = useMemo(() => {
    if (series.length < 2) return null
    const vals = series.map((p) => p[1])
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const span = max - min || 1
    const pts = series.map((p, i) => [(i / (series.length - 1)) * W, 18 + (H - 36) * (1 - (p[1] - min) / span)] as const)
    // Catmull-Rom → cubic Bézier for a gentle curve.
    let d = `M${pts[0]![0]},${pts[0]![1]}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i]!
      const p1 = pts[i]!
      const p2 = pts[i + 1]!
      const p3 = pts[i + 2] ?? p2
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`
    }
    return { pts, line: d, area: `${d} L${W},${H} L0,${H} Z` }
  }, [series])

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!geo) return
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left) / r.width) * (series.length - 1))
    const k = Math.max(0, Math.min(series.length - 1, i))
    setHi(k)
    onHover(k)
  }
  const leave = () => {
    setHi(null)
    onHover(null)
  }

  if (!geo) return <div className={cx('h-[240px] max-phone:h-[170px]', loading && 'animate-pulse bg-surface-2/60')} />
  const p = hi != null ? geo.pts[hi] : null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block w-full h-[240px] max-phone:h-[170px] [touch-action:pan-y]" onPointerMove={move} onPointerLeave={leave} role="img" aria-label="Net worth over time">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={geo.area} fill={`url(#${id})`} />
      <path d={geo.line} fill="none" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {p && (
        <g className="pointer-events-none">
          <line x1={p[0]} x2={p[0]} y1={0} y2={H} stroke={color} strokeWidth="1" strokeDasharray="3 4" opacity="0.5" vectorEffect="non-scaling-stroke" />
        </g>
      )}
    </svg>
  )
}
