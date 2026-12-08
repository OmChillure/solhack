import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'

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

/** A small 7-day price line, green when it ended higher than it started, red when lower. */
export function Sparkline({ prices, width = 120, height = 36 }: { prices: number[] | undefined; width?: number; height?: number }) {
  const p = (prices ?? []).filter((v) => Number.isFinite(v) && v > 0)
  if (p.length < 2) return <span className="inline-block text-fg-3" style={{ width, textAlign: 'center' }}>—</span>
  const min = Math.min(...p)
  const max = Math.max(...p)
  const span = max - min || 1
  const step = width / (p.length - 1)
  const d = p.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${(2 + (height - 4) * (1 - (v - min) / span)).toFixed(1)}`).join('')
  const up = p.at(-1)! >= p[0]!
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block ml-auto" aria-hidden="true">
      <path d={d} fill="none" stroke={up ? 'var(--good)' : 'var(--bad)'} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}
