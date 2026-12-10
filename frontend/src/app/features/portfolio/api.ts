import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useTapeWallet } from '../../hooks/useTapeWallet'
import { api } from '../../lib/api'
import { getWalletBalances } from '../../lib/solana'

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
}

/** A Tape fund the user holds: the tokens bought for it, at today's prices. */
export interface FundHolding {
  slug: string
  name: string
  value: number
  change24h: number | null
  /** Value minus the USDC put in. */
  pnl: number | null
  holdings: { mint: string; symbol: string; coinId: string | null; amount: number; value: number; change24h: number | null }[]
}

export interface Portfolio {
  wallet: string
  updatedAt: string | null
  totalValue: number
  change24h: { usd: number; pct: number | null }
  /** Tokens held directly (a fund's share of a token is in `funds`). Crypto other than cash isn't in totalValue. */
  holdings: Holding[]
  funds: FundHolding[]
  /** Dust and unpriced tokens left out. */
  hidden: number
}

export interface ValueHistory {
  days: number
  series: [number, number][]
  /** Share of today's value that is cash or has price history. */
  coverage: number
}

/** The wallet's balances, read by this browser from Solana (each user on their own RPC quota). */
const balancesQuery = (owner: string) => ({
  queryKey: ['portfolio', 'balances', owner],
  queryFn: () => getWalletBalances(owner),
  staleTime: 5_000,
})

/** The signed-in user's Tape wallet: balances from Solana, priced and sorted by the backend. */
export function usePortfolio() {
  const qc = useQueryClient()
  const owner = useTapeWallet()?.address ?? null
  return useQuery({
    queryKey: ['portfolio', 'value', owner],
    enabled: !!owner,
    staleTime: 15_000,
    refetchInterval: 30_000,
    queryFn: async () => api<Portfolio>('/api/portfolio', { method: 'POST', json: { balances: await qc.fetchQuery(balancesQuery(owner!)) } }),
  })
}

/** What the chart covers: everything counted, the stocks held directly, or the funds. */
export type ChartScope = 'all' | 'stocks' | 'funds'

export function usePortfolioChart(days: '1' | '7' | '30' | '90' | '180' | '365' | 'max', scope: ChartScope, enabled: boolean) {
  const qc = useQueryClient()
  const owner = useTapeWallet()?.address ?? null
  return useQuery({
    queryKey: ['portfolio', 'chart', owner, days, scope],
    enabled: enabled && !!owner,
    staleTime: 5 * 60_000,
    queryFn: async () => api<ValueHistory>('/api/portfolio/chart', { method: 'POST', json: { days, scope, balances: await qc.fetchQuery(balancesQuery(owner!)) } }),
  })
}

/**
 * After a trade or transfer: balances are read again at once, and once more a few seconds later
 * in case the RPC hadn't seen the transaction yet.
 */
export function refreshPortfolio(qc: QueryClient) {
  const again = () => qc.invalidateQueries({ queryKey: ['portfolio'] })
  again()
  setTimeout(again, 4_000)
}
