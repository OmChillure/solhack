import { useId, useMemo, useState, type PointerEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { cx, tabBtn, tabs } from '../../components/ui/styles'
import { usdPrice } from '../../lib/format'

export const PERIODS = [
  { key: '1', label: '24H', long: '24 hours' },
  { key: '90', label: '3M', long: '3 months' },
  { key: '365', label: '1Y', long: '1 year' },
] as const
export type Period = (typeof PERIODS)[number]['key']

const W = 800
const H = 260
const PAD = 8

const HOUR = 3_600_000

/** Holdings the chart prices: the biggest with a CoinGecko id, until they make up 85% of the basket. */
function chartHoldings(holdings: ChartHolding[]) {
  const out: ChartHolding[] = []
  let w = 0
  for (const h of [...holdings].filter((h) => h.coinId).sort((a, b) => b.weight - a.weight)) {
    if (w >= 0.85 || out.length >= 30) break
    out.push(h)
    w += h.weight
  }
  return out
}

/**
 * The basket's last 24 hours from CoinGecko's hourly 7-day sparkline (one public call for every
 * holding), weighted like the basket, as percent from 24 hours ago.
 */
async function dayPoints(holdings: ChartHolding[]): Promise<[number, number][]> {
  const picked = chartHoldings(holdings)
  if (!picked.length) return []
  const rows = await api<{ id: string; last_updated: string; sparkline_in_7d?: { price: number[] } }[]>(
    `/api/public/coins/markets?vs_currency=usd&sparkline=true&per_page=250&ids=${picked.map((h) => h.coinId).join(',')}`,
    { anon: true },
  )
  const byId = new Map(rows.map((r) => [r.id, r]))
  const series = picked.flatMap((h) => {
    const p = byId.get(h.coinId!)?.sparkline_in_7d?.price?.slice(-25) ?? []
    return p.length === 25 && p[0]! > 0 ? [{ w: h.weight, p }] : []
  })
  const w = series.reduce((a, s) => a + s.w, 0)
  if (!w) return []
  const end = Math.max(...rows.map((r) => Date.parse(r.last_updated)).filter(Number.isFinite))
  return Array.from({ length: 25 }, (_, k) => [end - (24 - k) * HOUR, (series.reduce((a, s) => a + s.w * (s.p[k]! / s.p[0]!), 0) / w - 1) * 100])
}

export type ChartHolding = { coinId: string | null; weight: number }

export const useFundChart = (slug: string, days: Period, holdings: ChartHolding[]) =>
  useQuery({
    queryKey: ['funds', slug, 'chart', days],
    // 24H is built from the holdings, so it waits for them.
    enabled: days !== '1' || holdings.length > 0,
    staleTime: days === '1' ? 5 * 60_000 : 30 * 60_000,
    queryFn: async () =>
      days === '1'
        ? { points: await dayPoints(holdings) }
        : api<{ points: [number, number][] }>(`/api/public/funds/${slug}/chart?days=${days}`, { anon: true }),
  })

/** Four or five round steps across [lo, hi] for the % axis. */
function niceTicks(lo: number, hi: number) {
  const raw = (hi - lo) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6))
  return { ticks: out, decimals: step < 1 ? (step < 0.1 ? 2 : 1) : 0 }
}

export type ChartPeriod = { key: string; label: string; long: string }

const xLabel = (t: number, period: string) =>
  period === '1'
    ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric' })
    : period === '365' || period === '180' || period === 'max'
      ? new Date(t).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }).replace(' ', " '")
      : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`

/** Today's basket over 24 hours, 3 months or a year, as percent from the start. */
export function FundChart({ slug, name, holdings, period, onPeriod, headline }: { slug: string; name: string; holdings: ChartHolding[]; period: Period; onPeriod: (p: Period) => void; headline?: ReactNode }) {
  const chart = useFundChart(slug, period, holdings)
  return <LineChart points={chart.data?.points ?? []} name={name} period={period} onPeriod={onPeriod} headline={headline} unit="pct" loading={chart.isLoading} failed={chart.isError} />
}

/** Axis label for a price: decimals only when the step between ticks is under a dollar. */
const usdTick = (v: number, step: number) => {
  const d = step < 1 ? (step < 0.1 ? 2 : 1) : 0
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`
}

/**
 * The Tape line chart: one accent line over a soft fill, a value axis on the right and dates below,
 * a live dot at the end and a crosshair with a tooltip on hover. `unit` says whether the points are
 * percent from the start (funds) or USD prices (assets).
 */
export function LineChart<P extends string>({ points, name, period, onPeriod, headline, unit, loading, failed, periods = PERIODS as unknown as readonly { key: P; label: string; long: string }[], tone = 'accent', hideTabs = false }: { points: [number, number][]; name: string; period: P; onPeriod: (p: P) => void; headline?: ReactNode; unit: 'pct' | 'usd'; loading?: boolean; failed?: boolean; periods?: readonly { key: P; label: string; long: string }[]; tone?: 'accent' | 'good' | 'bad'; hideTabs?: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  const gradId = useId()
  const color = tone === 'good' ? 'var(--good)' : tone === 'bad' ? 'var(--bad)' : 'var(--accent)'
  const fmt = unit === 'pct' ? pct : (v: number) => usdPrice(v)

  const geo = useMemo(() => {
    if (points.length < 2) return null
    const vals = points.map((p) => p[1])
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const span = (max - min || 1) * 1.3
    const lo = min - (span / 1.3) * 0.15
    const step = (W - PAD * 2) / (points.length - 1)
    const coords = points.map((p, i) => [PAD + i * step, PAD + (H - PAD * 2) * (1 - (p[1] - lo) / span)] as const)
    const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
    const area = `${line} L${coords.at(-1)![0].toFixed(1)},${H} L${PAD},${H} Z`
    const yOf = (v: number) => PAD + (H - PAD * 2) * (1 - (v - lo) / span)
    const yt = niceTicks(lo, lo + span)
    const tickStep = yt.ticks.length > 1 ? yt.ticks[1]! - yt.ticks[0]! : 1
    const yTicks = yt.ticks
      .map((v) => ({ v, y: yOf(v), label: unit === 'pct' ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(yt.decimals)}%` : usdTick(v, tickStep) }))
      .filter((t) => t.y > 6 && t.y < H - 6)
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const i = Math.round(f * (points.length - 1))
      return { x: coords[i]![0], label: xLabel(points[i]![0], period), f }
    })
    return { coords, line, area, step, min, max, yTicks, xTicks }
  }, [points, period, unit])

  const hp = hover !== null && geo ? { p: points[hover]!, c: geo.coords[hover]! } : null
  const last = geo?.coords.at(-1)

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!geo) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    setHover(Math.min(points.length - 1, Math.max(0, Math.round((x - PAD) / geo.step))))
  }

  return (
    <div>
      <div className={cx('mb-4 flex items-center justify-between gap-3', hideTabs && 'hidden')}>
        <div className={tabs} role="tablist" aria-label="Chart period">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              onClick={() => {
                onPeriod(p.key)
                setHover(null)
              }}
              className={tabBtn(period === p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
        {headline}
      </div>

      <div className="flex">
      <div className="relative min-w-0 flex-1">
        {geo ? (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="block h-auto w-full [touch-action:pan-y]"
            role="img"
            aria-label={`${name}, ${periods.find((p) => p.key === period)?.long ?? ''}, from ${fmt(geo.min)} to ${fmt(geo.max)}`}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.18" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {geo.yTicks.map((t) => (
              <line key={t.v} x1={0} x2={W} y1={t.y} y2={t.y} stroke="var(--hair)" strokeWidth="1" strokeDasharray={unit === 'pct' && t.v === 0 ? undefined : '2 4'} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={geo.area} fill={`url(#${gradId})`} />
            <path d={geo.line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
            {last && (
              <>
                <circle cx={last[0]} cy={last[1]} r="7" fill={color} opacity="0.2" className="animate-pulse motion-reduce:animate-none" />
                <circle cx={last[0]} cy={last[1]} r="3.5" fill={color} />
              </>
            )}
            {hp && (
              <g className="pointer-events-none">
                <line x1={hp.c[0]} x2={hp.c[0]} y1={0} y2={H} stroke={color} strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
                <circle cx={hp.c[0]} cy={hp.c[1]} r="4.5" fill={color} stroke="var(--surface)" strokeWidth="2" />
              </g>
            )}
          </svg>
        ) : (
          <div className="aspect-[800/260] w-full grid place-items-center rounded-[12px] bg-surface-2 text-[12px] text-fg-3">
            {failed ? 'Chart unavailable right now' : loading ? '' : 'Not enough price history yet'}
          </div>
        )}

        <div
          className={cx(
            'pointer-events-none absolute top-0 -translate-x-1/2 rounded-[8px] border border-hair bg-surface px-3 py-[6px] shadow-[0_4px_12px_rgba(0,0,0,0.08)] transition-opacity duration-150',
            hp ? 'opacity-100' : 'opacity-0',
          )}
          style={{ left: hp ? `clamp(56px, ${(hp.c[0] / W) * 100}%, calc(100% - 56px))` : '50%' }}
        >
          {hp && (
            <>
              <p className="m-0 whitespace-nowrap text-[14px] font-medium tabular-nums">{fmt(hp.p[1])}</p>
              <p className="m-0 whitespace-nowrap text-[12px] text-fg-3">
                {period === '1' ? new Date(hp.p[0]).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : new Date(hp.p[0]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </>
          )}
        </div>
      </div>
        <div className="relative w-14 shrink-0" aria-hidden="true">
          {geo?.yTicks.map((t) => (
            <span key={t.v} className="absolute right-0 -translate-y-1/2 text-[11px] leading-none text-fg-3 tabular-nums" style={{ top: `${(t.y / H) * 100}%` }}>
              {t.label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative mr-14 mt-2 h-4" aria-hidden="true">
        {geo?.xTicks.map((t) => (
          <span
            key={t.f}
            className={cx('absolute top-0 whitespace-nowrap text-[11px] leading-none text-fg-3 tabular-nums', t.f === 0 ? '' : t.f === 1 ? '-translate-x-full' : '-translate-x-1/2')}
            style={{ left: `${(t.x / W) * 100}%` }}
          >
            {t.label}
          </span>
        ))}
      </div>
      <p className="m-0 mt-3 text-[12px] text-fg-3">Source: CoinGecko API</p>
    </div>
  )
}
