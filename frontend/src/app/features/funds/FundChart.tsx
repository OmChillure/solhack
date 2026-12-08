import { useId, useMemo, useState, type PointerEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { cx, muted, small } from '../../components/ui/styles'
import { Change } from '../../components/ui/Change'

const PERIODS = [
  { key: '90', label: '3M' },
  { key: '365', label: '1Y' },
] as const
type Period = (typeof PERIODS)[number]['key']

const W = 800
const H = 300
const PAD = 8

const useFundChart = (slug: string, days: Period) =>
  useQuery({
    queryKey: ['funds', slug, 'chart', days],
    staleTime: 30 * 60_000,
    queryFn: () => api<{ days: number; points: [number, number][] }>(`/api/public/funds/${slug}/chart?days=${days}`, { anon: true }),
  })

/** Today's basket over 3 months or a year (percent from the start), with a crosshair on hover. */
export function FundChart({ slug, name }: { slug: string; name: string }) {
  const [period, setPeriod] = useState<Period>('90')
  const [hover, setHover] = useState<number | null>(null)
  const chart = useFundChart(slug, period)
  const gradId = useId()
  const points = chart.data?.points ?? []

  const geo = useMemo(() => {
    if (points.length < 2) return null
    const vals = points.map((p) => p[1])
    const min = Math.min(...vals, 0)
    const max = Math.max(...vals, 0)
    const span = max - min || 1
    const step = (W - PAD * 2) / (points.length - 1)
    const y = (v: number) => PAD + (H - PAD * 2) * (1 - (v - min) / span)
    const coords = points.map((p, i) => [PAD + i * step, y(p[1])] as const)
    const line = coords.map(([x, yy], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${yy.toFixed(1)}`).join(' ')
    const area = `${line} L${coords.at(-1)![0].toFixed(1)},${H} L${PAD},${H} Z`
    return { coords, line, area, step, zero: y(0) }
  }, [points])

  const end = points.at(-1)?.[1] ?? 0
  const up = end >= 0
  const color = up ? 'var(--good-text)' : 'var(--bad-text)'
  const hp = hover !== null && geo ? { p: points[hover]!, c: geo.coords[hover]! } : null

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!geo) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    setHover(Math.min(points.length - 1, Math.max(0, Math.round((x - PAD) / geo.step))))
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-[6px]" role="tablist" aria-label="Chart period">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              onClick={() => {
                setPeriod(p.key)
                setHover(null)
              }}
              className={cx(
                'h-8 px-4 rounded-full border-0 text-[13px] font-medium cursor-pointer transition-colors duration-150',
                period === p.key ? 'bg-fg text-on-text' : 'bg-surface-2 text-fg-2 hover:text-fg',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        {geo && (
          <span className="text-[14px] font-medium">
            <Change value={end} />
          </span>
        )}
      </div>

      <div className="relative">
        {geo ? (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="block w-full h-[260px] max-tablet:h-[200px] [touch-action:pan-y]"
            role="img"
            aria-label={`${name}, ${period === '90' ? '3 months' : '1 year'}: ${end >= 0 ? 'up' : 'down'} ${Math.abs(end).toFixed(2)}%`}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.16" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1={0} x2={W} y1={geo.zero} y2={geo.zero} stroke="var(--hair-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            <path d={geo.area} fill={`url(#${gradId})`} />
            <path d={geo.line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {hp && (
              <line x1={hp.c[0]} x2={hp.c[0]} y1={0} y2={H} stroke={color} strokeDasharray="3 3" opacity="0.5" vectorEffect="non-scaling-stroke" />
            )}
          </svg>
        ) : (
          <div className={cx('grid place-items-center h-[260px] max-tablet:h-[200px] rounded-[12px] bg-surface-2', muted, small)}>
            {chart.isError ? 'Chart unavailable right now' : chart.isLoading ? '' : 'Not enough price history yet'}
          </div>
        )}
        {/* Dots are HTML so they stay round while the SVG stretches. */}
        {geo && (
          <>
            <span
              className="absolute w-2 h-2 -ml-1 -mt-1 rounded-full pointer-events-none"
              style={{ left: `${(geo.coords.at(-1)![0] / W) * 100}%`, top: `${(geo.coords.at(-1)![1] / H) * 100}%`, background: color }}
            />
            {hp && (
              <>
                <span
                  className="absolute w-[10px] h-[10px] -ml-[5px] -mt-[5px] rounded-full border-2 border-surface pointer-events-none"
                  style={{ left: `${(hp.c[0] / W) * 100}%`, top: `${(hp.c[1] / H) * 100}%`, background: color }}
                />
                <div
                  className="absolute top-0 -translate-x-1/2 pointer-events-none rounded-[8px] border border-hair bg-surface px-3 py-[6px] shadow-[0_4px_12px_rgba(0,0,0,0.06)]"
                  style={{ left: `clamp(56px, ${(hp.c[0] / W) * 100}%, calc(100% - 56px))` }}
                >
                  <div className="text-[13px] font-medium whitespace-nowrap">
                    <Change value={hp.p[1]} />
                  </div>
                  <div className={cx(muted, 'text-[11px] whitespace-nowrap')}>
                    {new Date(hp.p[0]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
