import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'

export interface TradeLeg {
  ticker: string
  mint: string
  side: 'buy' | 'sell'
  inUsd: number | null
  outUsd: number | null
  depositUsd: number
  status: 'quoted' | 'blocked' | 'done' | 'failed'
  reason: string | null
  signature: string | null
}

export interface TradeSummary {
  swaps: number
  blocked: { ticker: string; reason: string | null }[]
  inUsd: number
  outUsd: number
  /** Token-account deposits: come back when the accounts are closed. */
  depositUsd: number
  /** Fee and spread: gone. */
  costUsd: number
}

export interface FundOrder {
  id: string
  slug: string
  kind: 'buy' | 'sell' | 'rebalance'
  status: 'quoted' | 'sending' | 'done' | 'partial' | 'failed'
  createdAt: string
  finishedAt: string | null
  legs: TradeLeg[]
  summary: TradeSummary
}

export interface FundQuote {
  order: FundOrder
  transactions: { requestId: string; ticker: string; transaction: string }[]
}

export interface FundPosition {
  valueUsd: number
  netDepositUsd: number
  holdings: { mint: string; ticker: string | null; valueUsd: number | null }[]
  autoRebalance: boolean
  rebalancedAt: string | null
  orders: FundOrder[]
}

export type TradeRequest = { side: 'buy'; amount: string } | { side: 'sell'; fraction: number }

export const useFundPosition = (slug: string, enabled: boolean) =>
  useQuery({
    queryKey: ['funds', slug, 'position'],
    enabled,
    staleTime: 30_000,
    queryFn: () => api<FundPosition>(`/api/funds/${slug}/position`),
  })

/** Tape's signer id for auto-rebalancing; null when the server isn't set up for it. */
export const useFundSigner = (enabled: boolean) =>
  useQuery({
    queryKey: ['funds', 'signer'],
    enabled,
    staleTime: Infinity,
    queryFn: () => api<{ signerId: string | null }>('/api/funds/signer'),
  })

export const quoteFundTrade = (slug: string, req: TradeRequest) => api<FundQuote>(`/api/funds/${slug}/quote`, { method: 'POST', json: req })

export const executeFundOrder = (id: string, signed: { requestId: string; signedTransaction: string }[]) =>
  api<{ order: FundOrder }>(`/api/funds/orders/${id}/execute`, { method: 'POST', json: { signed } })

export const setAutoRebalance = (slug: string, enabled: boolean) =>
  api<{ autoRebalance: boolean }>(`/api/funds/${slug}/auto`, { method: 'POST', json: { enabled } })
