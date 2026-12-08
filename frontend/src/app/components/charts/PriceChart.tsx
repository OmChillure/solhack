import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { usdPrice } from '../../lib/format'
import type { Series } from '../../types'
import { linkish, num, tbl, thNum } from '../ui/styles'

const M = { top: 14, right: 70, bottom: 28, left: 4 }

function niceTicks(min: number, max: number, count = 4) {
  const span = max - min || Math.abs(max) || 1
  const raw = span / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) out.push(+v.toFixed(10))
  return out
}

const fmtTime = (t: number, spanMs: number) =>
  new Date(t).toLocaleString('en-US', spanMs <= 2 * 86400_000 ? { hour: 'numeric', minute: '2-digit' } : spanMs <= 400 * 86400_000 ? { month: 'short', day: 'numeric' } : { month: 'short', year: '2-digit' })

const fmtFull = (t: number) =>
  new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/**
 * Single-series area chart (prices by default) (amber, 2px line) with crosshair + tooltip on
 * hover/touch, arrow-key scrubbing, and a data-table toggle for screen readers.
 */
export function PriceChart({
  series,
  label,
  height = 280,
  format = usdPrice,
  valueLabel = 'Price',
}: {
  series: Series
  label: string
  height?: number
  format?: (v: number) => string
  /** The data table's value column. */
  valueLabel?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const [active, setActive] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const gradId = useId()

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pts = useMemo(() => series.filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v)), [series])

  const geo = useMemo(() => {
    if (pts.length < 2) return null
    const t0 = pts[0]![0]
    const t1 = pts[pts.length - 1]![0]
    let lo = Infinity
    let hi = -Infinity
    for (const [, v] of pts) {
      if (v < lo) lo = v
      if (v > hi) hi = v
    }
    const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.02 || 1
    const yMin = lo - pad
    const yMax = hi + pad
    const iw = width - M.left - M.right
    const ih = height - M.top - M.bottom
    const x = (t: number) => M.left + ((t - t0) / (t1 - t0 || 1)) * iw
    const y = (v: number) => M.top + (1 - (v - yMin) / (yMax - yMin)) * ih
    const line = pts.map(([t, v], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join('')
    const area = `${line}L${x(t1).toFixed(1)},${M.top + ih}L${x(t0).toFixed(1)},${M.top + ih}Z`
    const yTicks = niceTicks(yMin, yMax, 4).filter((v) => v >= yMin && v <= yMax)
    const xTicks = Array.from({ length: 5 }, (_, i) => t0 + ((t1 - t0) * (i + 0.5)) / 5)
    return { t0, t1, x, y, line, area, yTicks, xTicks, iw, ih, lo, hi }
  }, [pts, width, height])

  if (!geo) return <div className="p-10 text-center text-fg-2">Not enough price history for this range.</div>

  const nearest = (px: number) => {
    const t = geo.t0 + ((px - M.left) / geo.iw) * (geo.t1 - geo.t0)
    let a = 0
    let b = pts.length - 1
    while (b - a > 1) {
      const m = (a + b) >> 1
      if (pts[m]![0] < t) a = m
      else b = m
    }
    return t - pts[a]![0] < pts[b]![0] - t ? a : b
  }

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setActive(nearest(M.left + ((e.clientX - r.left) / r.width) * geo.iw))
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const stride = e.shiftKey ? 10 : 1
    setActive((i) => Math.min(pts.length - 1, Math.max(0, (i ?? pts.length - 1) + (e.key === 'ArrowRight' ? stride : -stride))))
  }

  const ap = active !== null ? pts[active] : undefined
  const first = pts[0]![1]
  const last = pts[pts.length - 1]![1]
  const span = geo.t1 - geo.t0
  const tipLeft = ap ? geo.x(ap[0]) : 0
  const flip = tipLeft > width - 190

  return (
    <figure className="m-0">
      <div
        ref={wrapRef}
        className="relative rounded-[10px] outline-offset-4 touch-pan-y"
        tabIndex={0}
        role="img"
        aria-label={`${label}: from ${format(first)} to ${format(last)}; low ${format(geo.lo)}, high ${format(geo.hi)}. Use arrow keys to inspect points.`}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <svg className="block w-full h-auto overflow-visible" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {geo.yTicks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={M.left + geo.iw} y1={geo.y(v)} y2={geo.y(v)} className="stroke-hair stroke-1" />
              <text x={width - 4} y={geo.y(v)} dy="0.32em" textAnchor="end" className="fill-fg-3 text-[11px] tabular-nums">
                {format(v)}
              </text>
            </g>
          ))}
          {geo.xTicks.map((t) => (
            <text key={t} x={geo.x(t)} y={height - 8} textAnchor="middle" className="fill-fg-3 text-[11px] tabular-nums">
              {fmtTime(t, span)}
            </text>
          ))}
          <path d={geo.area} fill={`url(#${gradId})`} />
          <path d={geo.line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {ap && (
            <g pointerEvents="none">
              <line x1={geo.x(ap[0])} x2={geo.x(ap[0])} y1={M.top} y2={M.top + geo.ih} className="stroke-hair-strong stroke-1" />
              <circle cx={geo.x(ap[0])} cy={geo.y(ap[1])} r="5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
            </g>
          )}
          {/* Hit area larger than the line: the whole plot. */}
          <rect
            x={M.left}
            y={0}
            width={geo.iw}
            height={height}
            fill="transparent"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
        {ap && (
          <div
            className="absolute top-2 py-2 px-[10px] rounded-[8px] border border-hair-strong bg-surface-3 pointer-events-none whitespace-nowrap [box-shadow:0_12px_30px_var(--shadow)]"
            style={{ left: tipLeft, transform: `translateX(${flip ? 'calc(-100% - 12px)' : '12px'})` }}>
            <div className="font-semibold tabular-nums">{format(ap[1])}</div>
            <div className="text-[11px] text-fg-2">{fmtFull(ap[0])}</div>
          </div>
        )}
      </div>
      <figcaption className="flex justify-between mt-[6px] text-[12px] text-fg-3">
        <span>{label}</span>
        <button type="button" className={linkish} onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
          {showTable ? 'Hide data' : 'View data'}
        </button>
      </figcaption>
      {showTable && (
        <div className="max-h-[260px] overflow-auto mt-2 border border-hair rounded-[10px]">
          <table className={tbl({ compact: true })}>
            <thead>
              <tr>
                <th>Time</th>
                <th className={thNum}>{valueLabel}</th>
              </tr>
            </thead>
            <tbody>
              {pts
                .filter((_, i) => i % Math.max(1, Math.floor(pts.length / 60)) === 0 || i === pts.length - 1)
                .reverse()
                .map(([t, v]) => (
                  <tr key={t}>
                    <td>{fmtFull(t)}</td>
                    <td className={num}>{format(v)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  )
}
