import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'

export const PERIODS = [
  { key: '1', label: '24H', long: '24 hours' },
  { key: '90', label: '3M', long: '3 months' },
  { key: '365', label: '1Y', long: '1 year' },
] as const
export type Period = (typeof PERIODS)[number]['key']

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
export function niceTicks(lo: number, hi: number) {
  const raw = (hi - lo) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6))
  return { ticks: out, decimals: step < 1 ? (step < 0.1 ? 2 : 1) : 0 }
}

export type ChartPeriod = { key: string; label: string; long: string }

export const xLabel = (t: number, period: string) =>
  period === '1'
    ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric' })
    : period === '365' || period === '180' || period === 'max'
      ? new Date(t).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }).replace(' ', " '")
      : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export const pctLabel = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`

/** Axis label for a price: decimals only when the step between ticks is under a dollar. */
export const usdTick = (v: number, step: number) => {
  const d = step < 1 ? (step < 0.1 ? 2 : 1) : 0
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`
}

/** Each holding's last 7 days of hourly prices from CoinGecko, in one public call, by coin id. */
export const useSparklines = (coinIds: string[]) =>
  useQuery({
    queryKey: ['sparklines', coinIds.join(',')],
    enabled: coinIds.length > 0,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const rows = await api<{ id: string; sparkline_in_7d?: { price: number[] } }[]>(
        `/api/public/coins/markets?vs_currency=usd&sparkline=true&per_page=250&ids=${coinIds.join(',')}`,
        { anon: true },
      )
      return new Map(rows.map((r) => [r.id, r.sparkline_in_7d?.price ?? []]))
    },
  })
