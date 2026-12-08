import { useId, useMemo, useState, type PointerEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { cx } from '../../components/ui/styles'

export const PERIODS = [
  { key: '90', label: '3M', long: '3 months' },
  { key: '365', label: '1Y', long: '1 year' },
] as const
export type Period = (typeof PERIODS)[number]['key']

const W = 800
const H = 405
const PAD = 8

const useFundChart = (slug: string, days: Period) =>
  useQuery({
    queryKey: ['funds', slug, 'chart', days],
    staleTime: 30 * 60_000,
    queryFn: () => api<{ days: number; points: [number, number][] }>(`/api/public/funds/${slug}/chart?days=${days}`, { anon: true }),
  })

const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`

/**
 * Today's basket over 3 months or a year, as percent from the start: one accent line over a soft
 * fill, no axes, the period's range top right, a live dot at the end and a crosshair on hover.
 */
export function FundChart({ slug, name, period, onPeriod }: { slug: string; name: string; period: Period; onPeriod: (p: Period) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  const chart = useFundChart(slug, period)
  const gradId = useId()
  const points = chart.data?.points ?? []

  const geo = useMemo(() => {
    if (points.length < 2) return null
    const vals = points.map((p) => p[1])
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const span = max - min || 1
    const step = (W - PAD * 2) / (points.length - 1)
    const coords = points.map((p, i) => [PAD + i * step, PAD + (H - PAD * 2) * (1 - (p[1] - min) / span)] as const)
    const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
    const area = `${line} L${coords.at(-1)![0].toFixed(1)},${H} L${PAD},${H} Z`
    return { coords, line, area, step, min, max }
  }, [points])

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
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex gap-[6px]" role="tablist" aria-label="Chart period">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              onClick={() => {
                onPeriod(p.key)
                setHover(null)
              }}
              className={cx(
                'h-8 px-4 rounded-full border-0 text-[14px] font-medium cursor-pointer transition-colors duration-150',
                period === p.key ? 'bg-accent text-white' : 'bg-surface-2 text-fg-3 hover:text-fg',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        {geo && (
          <p className="m-0 text-[12px] text-fg-3 tabular-nums">
            {pct(geo.min)} – {pct(geo.max)}
          </p>
        )}
      </div>

      <div className="relative">
        {geo ? (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="block h-auto w-full [touch-action:pan-y]"
            role="img"
            aria-label={`${name}, ${PERIODS.find((p) => p.key === period)!.long}, from ${pct(geo.min)} to ${pct(geo.max)}`}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={geo.area} fill={`url(#${gradId})`} />
            <path d={geo.line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
            {last && (
              <>
                <circle cx={last[0]} cy={last[1]} r="7" fill="var(--accent)" opacity="0.2" className="animate-pulse motion-reduce:animate-none" />
                <circle cx={last[0]} cy={last[1]} r="3.5" fill="var(--accent)" />
              </>
            )}
            {hp && (
              <g className="pointer-events-none">
                <line x1={hp.c[0]} x2={hp.c[0]} y1={0} y2={H} stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
                <circle cx={hp.c[0]} cy={hp.c[1]} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
              </g>
            )}
          </svg>
        ) : (
          <div className="aspect-[800/405] w-full grid place-items-center rounded-[12px] bg-surface-2 text-[12px] text-fg-3">
            {chart.isError ? 'Chart unavailable right now' : chart.isLoading ? '' : 'Not enough price history yet'}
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
              <p className="m-0 whitespace-nowrap text-[14px] font-medium tabular-nums">{pct(hp.p[1])}</p>
              <p className="m-0 whitespace-nowrap text-[12px] text-fg-3">
                {new Date(hp.p[0]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </>
          )}
        </div>
      </div>
      <p className="m-0 mt-3 text-right text-[12px] text-fg-3">Today’s basket, from its tokens’ prices</p>
    </div>
  )
}
