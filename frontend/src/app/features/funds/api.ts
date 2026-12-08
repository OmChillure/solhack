import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'

/** Tape funds: response shapes of /api/public/funds and the hooks that load them (no sign-in). */

/** copy: one real fund's weights; blend: several managers' books averaged; buys: what managers bought this week. */
export type FundKind = 'copy' | 'blend' | 'buys'

export interface FundSource {
  fund: string
  name: string
  issuer: string
  page: string
}

export type IssuerId = 'xstocks' | 'backpack' | 'securitize' | 'ondo'

export interface FundTop {
  ticker: string
  symbol: string
  icon: string | null
  /** Share of the basket, 0–1. */
  weight: number
  /** Whose Solana token the basket holds for this stock. */
  issuer: IssuerId
}

export interface FundMove {
  fund: string
  date: string
  ticker: string
  name: string
  kind: 'new' | 'exit' | 'add' | 'trim'
  shares: number | null
  percent: number | null
}

export interface FundCard {
  slug: string
  name: string
  kind: FundKind
  tagline: string
  rule: string
  sources: FundSource[]
  /** The portfolios it is built from ("ARKK"; "ARK Invest", "BlackRock"…). */
  books: string[]
  asOf: string
  builtAt: string
  listed: boolean
  reason: string | null
  holdingsCount: number
  /** Today's basket over 24 hours (live), and over 1, 3, 6 and 12 months from the stocks' price history, in percent. */
  change24h: number | null
  change30d: number | null
  change90d: number | null
  change180d: number | null
  change365d: number | null
  /** Weighted cost of a $1,000 Jupiter buy of each token, in percent. */
  cost1k: number | null
  /** Share of the source's weight that trades on Solana, 0–1 (null for buys). */
  coverage: number | null
  /** Share of the source's weight this basket holds, 0–1 (null for buys). */
  copied: number | null
  issuers: IssuerId[]
  top: FundTop[]
  latestMoves: FundMove[]
  rebalanceCount: number
}

export interface FundRules {
  /** A copy fund lists only when this share of the real fund (0–1) trades on Solana. */
  minCoverage: number
  maxCostPct: number
  /** Share of its target size a basket needs (0–1), and never fewer than minNames. */
  minFill: number
  minNames: number
  maxOverlap: number
  staleDays: number
}

export interface FundsResponse {
  funds: FundCard[]
  rules: FundRules
  lastRun: { startedAt: string; finishedAt: string | null; ok: boolean | null } | null
}

export interface FundHolding extends FundTop {
  name: string
  mint: string
  coinId: string
  /** What picked it: weight in the real fund (copy) or average weight (blend), in percent; dollars bought (buys). */
  sourceWeight: number | null
  cost1k: number | null
  price: number | null
  change24h: number | null
  change30d: number | null
  change90d: number | null
  change180d: number | null
  change365d: number | null
  /** The stock's asset page (where every issuer's token can be traded); null when CoinGecko has none. */
  rwaId: string | null
}

export interface FundDetail extends FundCard {
  holdings: FundHolding[]
  moves: FundMove[]
  rebalance: { ticker: string; symbol: string; kind: 'in' | 'out' | 'up' | 'down'; from: number | null; to: number | null }[]
  notes: string[]
  maxNames: number
  /** Fewest stocks it may list with. */
  minNames: number
  cap: number
}

export const useFunds = () =>
  useQuery({
    queryKey: ['funds'],
    queryFn: () => api<FundsResponse>('/api/public/funds', { anon: true }),
    // Prices move all day; while the first build runs, check back sooner.
    refetchInterval: (q) => (q.state.data && q.state.data.funds.length === 0 ? 15_000 : 60_000),
  })

export const useFund = (slug: string | null) =>
  useQuery({
    queryKey: ['funds', slug],
    enabled: !!slug,
    queryFn: () => api<FundDetail>(`/api/public/funds/${encodeURIComponent(slug!)}`, { anon: true }),
    refetchInterval: 60_000,
  })
