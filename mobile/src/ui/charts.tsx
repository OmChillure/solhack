import { useId, useMemo, useState } from 'react'
import { View, type GestureResponderEvent } from 'react-native'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg'
import { niceTicks, pctLabel, PERIODS, usdTick, xLabel, type Period } from '../features/funds/chart'
import { usdPrice } from '../lib/format'
import { Faint, T, Tabs } from './core'
import { useColors } from './theme'

type Points = [number, number][]

/** A small 7-day price line, green when it ended higher than it started, red when lower. */
export function Sparkline({ prices, width = 64, height = 28 }: { prices: number[] | undefined; width?: number; height?: number }) {
  const c = useColors()
  // Enough detail at this size, and far cheaper in a long list than CoinGecko's 168 points.
  const all = (prices ?? []).filter((v) => Number.isFinite(v) && v > 0)
  const every = Math.max(1, Math.floor(all.length / 40))
  const p = all.filter((_, i) => i % every === 0 || i === all.length - 1)
  if (p.length < 2) return <View style={{ width, height }} />
  const min = Math.min(...p)
  const span = Math.max(...p) - min || 1
  const step = width / (p.length - 1)
  const d = p.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${(2 + (height - 4) * (1 - (v - min) / span)).toFixed(1)}`).join('')
  return (
    <Svg width={width} height={height}>
      <Path d={d} fill="none" stroke={p.at(-1)! >= p[0]! ? c.good : c.bad} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  )
}

/** Touch tracking for a chart: drag across it to read a point. */
function useScrub(count: number, width: number) {
  const [at, setAt] = useState<number | null>(null)
  const move = (e: GestureResponderEvent) => {
    if (!width || count < 2) return
    setAt(Math.max(0, Math.min(count - 1, Math.round((e.nativeEvent.locationX / width) * (count - 1)))))
  }
  return {
    at: at !== null && at < count ? at : null,
    handlers: {
      onStartShouldSetResponder: () => true,
      onMoveShouldSetResponder: () => true,
      onResponderGrant: move,
      onResponderMove: move,
      onResponderRelease: () => setAt(null),
      onResponderTerminate: () => setAt(null),
    },
  }
}

const H = 190

/**
 * The Tape line chart: one accent line over a soft fill, values on the right, dates below, and a
 * crosshair while you drag. `unit` says whether points are percent from the start or USD prices.
 */
export function LineChart<P extends string = Period>({ points, period, periods, onPeriod, unit, loading, failed }: { points: Points; period: P; periods?: readonly { key: P; label: string }[]; onPeriod: (p: P) => void; unit: 'pct' | 'usd'; loading?: boolean; failed?: boolean }) {
  const c = useColors()
  const id = useId()
  const [w, setW] = useState(0)
  const { at, handlers } = useScrub(points.length, w)
  const fmt = unit === 'pct' ? pctLabel : (v: number) => usdPrice(v)

  const geo = useMemo(() => {
    if (points.length < 2 || !w) return null
    const vals = points.map((p) => p[1])
    const min = Math.min(...vals)
    const span = (Math.max(...vals) - min || Math.abs(min) * 0.01 || 1) * 1.3
    const lo = min - (span / 1.3) * 0.15
    const y = (v: number) => 8 + (H - 16) * (1 - (v - lo) / span)
    const xy = points.map((p, i) => [(i / (points.length - 1)) * w, y(p[1])] as const)
    const line = xy.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${b.toFixed(1)}`).join('')
    const t = niceTicks(lo, lo + span)
    const step = t.ticks.length > 1 ? t.ticks[1]! - t.ticks[0]! : 1
    return {
      xy,
      line,
      area: `${line}L${w},${H}L0,${H}Z`,
      y: t.ticks.map((v) => ({ v, y: y(v), label: unit === 'pct' ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(t.decimals)}%` : usdTick(v, step) })).filter((x) => x.y > 8 && x.y < H - 8),
      x: [0, 0.5, 1].map((f) => xLabel(points[Math.round(f * (points.length - 1))]![0], period)),
    }
  }, [points, w, unit, period])

  const hit = at !== null && geo ? { p: points[at]!, xy: geo.xy[at]! } : null
  const last = geo?.xy.at(-1)

  return (
    <View style={{ gap: 10 }}>
      <Tabs value={period} options={periods ?? (PERIODS as unknown as readonly { key: P; label: string }[])} onChange={onPeriod} />
      <View style={{ height: 20 }}>
        {hit && (
          <T size={13} w={600} num>
            {fmt(hit.p[1])} <Faint>{new Date(hit.p[0]).toLocaleString('en-US', period === '1' ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', year: 'numeric' })}</Faint>
          </T>
        )}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)} {...handlers}>
          {geo ? (
            // The svg takes no touches, so positions are measured from the chart itself.
            <View pointerEvents="none">
              <Svg width={w} height={H}>
                <Defs>
                  <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={c.accent} stopOpacity={0.18} />
                    <Stop offset="1" stopColor={c.accent} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                {geo.y.map((t) => (
                  <Line key={t.v} x1={0} x2={w} y1={t.y} y2={t.y} stroke={c.hair} strokeWidth={1} strokeDasharray={unit === 'pct' && t.v === 0 ? undefined : '2 4'} />
                ))}
                <Path d={geo.area} fill={`url(#${id})`} />
                <Path d={geo.line} fill="none" stroke={c.accent} strokeWidth={2} strokeLinejoin="round" />
                {last && !hit && <Circle cx={last[0] - 3.5} cy={last[1]} r={3.5} fill={c.accent} />}
                {hit && <Line x1={hit.xy[0]} x2={hit.xy[0]} y1={0} y2={H} stroke={c.accent} strokeWidth={1} strokeDasharray="3 3" opacity={0.5} />}
                {hit && <Circle cx={hit.xy[0]} cy={hit.xy[1]} r={4.5} fill={c.accent} stroke={c.surface} strokeWidth={2} />}
              </Svg>
            </View>
          ) : (
            <View style={{ flex: 1, borderRadius: 12, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Faint>{failed ? 'Chart unavailable right now' : loading ? '' : 'Not enough price history yet'}</Faint>
            </View>
          )}
        </View>
        <View style={{ width: 48, height: H }}>
          {geo?.y.map((t) => (
            <Faint key={t.v} size={11} num right style={{ position: 'absolute', right: 0, top: t.y - 8 }}>{t.label}</Faint>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginRight: 48 }}>
        {geo?.x.map((l, i) => <Faint key={i} size={11}>{l}</Faint>)}
      </View>
      <Faint>Source: CoinGecko API</Faint>
    </View>
  )
}

/** The portfolio's value over time, edge to edge; drag to read a day. */
export function AreaChart({ series, up, onScrub }: { series: Points; up: boolean; onScrub: (i: number | null) => void }) {
  const c = useColors()
  const id = useId()
  const [w, setW] = useState(0)
  const { at, handlers } = useScrub(series.length, w)
  const color = up ? c.good : c.bad
  const geo = useMemo(() => {
    if (series.length < 2 || !w) return null
    const vals = series.map((p) => p[1])
    const min = Math.min(...vals)
    const span = Math.max(...vals) - min || 1
    const xy = series.map((p, i) => [(i / (series.length - 1)) * w, 14 + 132 * (1 - (p[1] - min) / span)] as const)
    const line = xy.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${b.toFixed(1)}`).join('')
    return { xy, line, area: `${line}L${w},160L0,160Z` }
  }, [series, w])
  const hit = at !== null && geo ? geo.xy[at]! : null
  const report = (fn: (e: GestureResponderEvent) => void) => (e: GestureResponderEvent) => {
    fn(e)
    if (w && series.length > 1) onScrub(Math.max(0, Math.min(series.length - 1, Math.round((e.nativeEvent.locationX / w) * (series.length - 1)))))
  }
  const end = (fn: () => void) => () => (fn(), onScrub(null))
  return (
    <View
      style={{ height: 160 }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      {...handlers}
      onResponderGrant={report(handlers.onResponderGrant)}
      onResponderMove={report(handlers.onResponderMove)}
      onResponderRelease={end(handlers.onResponderRelease)}
      onResponderTerminate={end(handlers.onResponderTerminate)}
    >
      {geo && (
        <View pointerEvents="none">
          <Svg width={w} height={160}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.22} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={geo.area} fill={`url(#${id})`} />
            <Path d={geo.line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
            {hit && <Line x1={hit[0]} x2={hit[0]} y1={0} y2={160} stroke={color} strokeWidth={1} strokeDasharray="3 4" opacity={0.5} />}
            {hit && <Circle cx={hit[0]} cy={hit[1]} r={4.5} fill={color} stroke={c.surface} strokeWidth={2} />}
          </Svg>
        </View>
      )}
    </View>
  )
}
