/**
 * Made-up portfolio for previewing the Portfolio tab with a gain: `?view=portfolio&demo=1`, on
 * local dev builds only. Nothing here is real data; the page says so while it is on.
 */
import type { PortfolioPeriod, Row } from './PortfolioView'

export const DEMO_ON = import.meta.env.DEV && new URLSearchParams(location.search).get('demo') === '1'

/** Holdings by ticker; icons and names for the stock tokens come from the live asset list. */
export const DEMO_ROWS: Omit<Row, 'icon'>[] = [
  { id: 'demo-fund-sp50', name: 'S&P 500 Top 50', symbol: 'Tape fund', ticker: null, sector: 'fund', value: 3820.4, change24h: 1.12, pnl: 412.36 },
  { id: 'demo-fund-ark', name: 'ARK Innovation', symbol: 'Tape fund', ticker: null, sector: 'fund', value: 1650.0, change24h: 2.84, pnl: 288.1 },
  { id: 'demo-nvda', name: 'NVIDIA', symbol: 'NVDAx', ticker: 'NVDA', sector: 'stock', value: 2140.75, change24h: 3.41, pnl: 521.9 },
  { id: 'demo-aapl', name: 'Apple', symbol: 'AAPLx', ticker: 'AAPL', sector: 'stock', value: 980.2, change24h: -0.62, pnl: 64.15 },
  { id: 'demo-tsla', name: 'Tesla', symbol: 'TSLAx', ticker: 'TSLA', sector: 'stock', value: 760.0, change24h: -2.18, pnl: -38.4 },
  { id: 'demo-msft', name: 'Microsoft', symbol: 'MSFTx', ticker: 'MSFT', sector: 'stock', value: 540.55, change24h: 0.47, pnl: 41.2 },
  { id: 'demo-spy', name: 'SPDR S&P 500 ETF', symbol: 'SPYx', ticker: 'SPY', sector: 'etf', value: 1210.0, change24h: 0.58, pnl: 96.75 },
  { id: 'demo-qqq', name: 'Invesco QQQ ETF', symbol: 'QQQx', ticker: 'QQQ', sector: 'etf', value: 640.3, change24h: 0.91, pnl: 58.4 },
  { id: 'demo-gold', name: 'Gold', symbol: 'XAU', ticker: 'XAU', sector: 'commodity', value: 420.0, change24h: -0.34, pnl: 22.6 },
  { id: 'demo-usdc', name: 'USD Coin', symbol: 'USDC', ticker: null, sector: 'cash', value: 318.12, change24h: 0, pnl: null },
]

/** How much the demo wallet grew over each period, as a fraction. */
const GROWTH: Record<PortfolioPeriod, number> = { '1': 0.0124, '7': 0.0341, '30': 0.0683, '90': 0.1252, '180': 0.1894, '365': 0.3141, max: 0.4417 }
const SPAN_DAYS: Record<PortfolioPeriod, number> = { '1': 1, '7': 7, '30': 30, '90': 90, '180': 180, '365': 365, max: 540 }

/** A steady random walk (same every time) that climbs to today's total. */
export function demoSeries(period: PortfolioPeriod, total: number): [number, number][] {
  const n = 120
  const now = Date.now()
  const span = SPAN_DAYS[period] * 86_400_000
  const start = total / (1 + GROWTH[period])
  let seed = period.length * 97 + SPAN_DAYS[period]
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5
  let drift = 0
  return Array.from({ length: n }, (_, i) => {
    const f = i / (n - 1)
    drift = drift * 0.94 + rand() * 0.012
    const wobble = i === n - 1 ? 0 : drift * Math.sin(f * Math.PI)
    return [now - span + f * span, start + (total - start) * f + total * wobble] as [number, number]
  })
}
