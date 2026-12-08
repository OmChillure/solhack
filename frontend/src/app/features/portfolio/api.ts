import { useQuery } from '@tanstack/react-query'
import { api, qs } from '../../lib/api'
import type { Range } from '../../lib/constants'

export type HoldingKind = 'stock' | 'cash' | 'crypto'

export interface Holding {
  mint: string
  symbol: string
  name: string
  coinId: string | null
  icon: string | null
  kind: HoldingKind
  /** For stock tokens: the share's ticker and the token's issuer. */
  ticker: string | null
  issuer: string | null
  amount: number
  price: number | null
  value: number
  change24h: number | null
  /** From the wallet's swaps. Null for a token that was only ever sent in. */
  avgBuyPrice: number | null
  unrealizedPnl: number | null
  realizedPnl: number | null
}

export interface Portfolio {
  wallet: string
  updatedAt: string | null
  totalValue: number
  change24h: { usd: number; pct: number | null }
  /** All-time, from the wallet's swaps. */
  pnl: { realized: number; unrealized: number } | null
  holdings: Holding[]
  /** Dust and unpriced tokens left out. */
  hidden: number
}

export interface ValueHistory {
  days: number
  series: [number, number][]
  /** Share of today's value that is cash or has price history. */
  coverage: number
}

/** The signed-in user's Tape wallet, priced by CoinGecko. */
export const usePortfolio = () =>
  useQuery({
    queryKey: ['portfolio'],
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: () => api<Portfolio>('/api/portfolio'),
  })

export const usePortfolioChart = (days: Range, enabled: boolean) =>
  useQuery({
    queryKey: ['portfolio', 'chart', days],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: () => api<ValueHistory>(`/api/portfolio/chart${qs({ days })}`),
  })
