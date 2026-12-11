import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, qs } from '../lib/api'
import { useAuth } from './useAuth'
import { getBalance, getScale } from '../lib/solana'
import type {
  AppUser,
  AssetType,
  ChartResponse,
  CoinDetail,
  CoinMarket,
  NewsItem,
  TokenProfile,
  RwaDetail,
  RwaMarket,
  WatchItem,
  WatchKind,
} from '../types'

const PAGE = 250

/* ── session ─────────────────────────────────────────────── */

/** Runs once per sign-in (and after linking a wallet): verifies tokens server-side and upserts the user. */
export const useSessionSync = (enabled: boolean) =>
  useQuery({
    queryKey: ['session'],
    enabled,
    staleTime: Infinity,
    queryFn: () =>
      api<{ user: AppUser; profileSynced: boolean }>('/api/auth/sync', {
        method: 'POST',
        identity: true,
      }),
  })

/** The signed-in user's account record (for the profile page). */
export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ user: AppUser; session: { expiresAt: number } }>('/api/auth/me'),
  })

/* ── RWA ─────────────────────────────────────────────────── */

export type RwaOrder = 'market_cap_desc' | 'volume_desc'

/** Tokenized RWAs, 250 per page, biggest first. `fetchNextPage` loads the long tail. Public: no sign-in. */
export const useRwaMarkets = (assetType: AssetType | undefined, order: RwaOrder) =>
  useInfiniteQuery({
    queryKey: ['rwa', 'markets', assetType ?? 'all', order],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<RwaMarket[]>(
        `/api/public/rwa/markets${qs({
          asset_type: assetType,
          order,
          per_page: PAGE,
          page: pageParam,
          sparkline: true,
          price_change_percentage: '1h,24h,7d,30d',
        })}`,
        { anon: true },
      ),
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length + 1 : undefined),
  })

export const useRwaByIds = (ids: string[]) =>
  useQuery({
    queryKey: ['rwa', 'byIds', ids],
    enabled: ids.length > 0,
    queryFn: () =>
      api<RwaMarket[]>(`/api/public/rwa/markets${qs({ ids: ids.join(','), sparkline: true, price_change_percentage: '7d' })}`, { anon: true }),
  })

export const useRwaDetail = (id: string | null) =>
  useQuery({ queryKey: ['rwa', 'detail', id], enabled: !!id, queryFn: () => api<RwaDetail>(`/api/rwa/${id}`) })

/* ── coins / categories ──────────────────────────────────── */

export const useCoinsByIds = (ids: string[]) =>
  useQuery({
    queryKey: ['coins', 'byIds', ids],
    enabled: ids.length > 0,
    queryFn: () =>
      api<CoinMarket[]>(`/api/public/coins/markets${qs({ ids: ids.join(','), sparkline: true, price_change_percentage: '7d' })}`, { anon: true }),
  })

/** Live prices for a set of tokens in any CoinGecko vs_currency (usd, inr, eur, btc…). */
export const useTokenPrices = (ids: string[], currency: string) =>
  useQuery({
    queryKey: ['coins', 'prices', ids, currency],
    enabled: ids.length > 0,
    staleTime: 60_000,
    queryFn: () => api<CoinMarket[]>(`/api/public/coins/markets${qs({ ids: ids.join(','), vs_currency: currency, per_page: 250 })}`, { anon: true }),
  })

export const useCoinDetail = (id: string | null) =>
  useQuery({ queryKey: ['coins', 'detail', id], enabled: !!id, queryFn: () => api<CoinDetail>(`/api/coins/${id}`) })

export const useCoinChart = (id: string | null, days: string) =>
  useQuery({
    queryKey: ['coins', 'chart', id, days],
    enabled: !!id,
    staleTime: 5 * 60_000,
    queryFn: () => api<ChartResponse>(`/api/coins/${id}/chart${qs({ days })}`),
  })

export const useCoinProfile = (id: string | null) =>
  useQuery({
    queryKey: ['coins', 'profile', id],
    enabled: !!id,
    staleTime: 5 * 60_000,
    queryFn: () => api<TokenProfile>(`/api/coins/${id}/profile`),
  })

export const useCoinNews = (id: string | null) =>
  useQuery({
    queryKey: ['coins', 'news', id],
    enabled: !!id,
    staleTime: 5 * 60_000,
    queryFn: () => api<NewsItem[]>(`/api/coins/${id}/news`),
  })

/** Public: no sign-in. */
/* ── watchlist ───────────────────────────────────────────── */

/** Signed out, the watchlist lives on this phone; signing in moves it to the account. */
const LOCAL_WATCH = 'tape-watchlist'
const readLocalWatch = async (): Promise<WatchItem[]> => {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(LOCAL_WATCH)) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
const writeLocalWatch = async (items: WatchItem[]) => {
  try {
    if (items.length) await AsyncStorage.setItem(LOCAL_WATCH, JSON.stringify(items))
    else await AsyncStorage.removeItem(LOCAL_WATCH)
  } catch {
    /* storage full: the star still flips for this visit */
  }
}
const watchKey = (authenticated: boolean) => ['watchlist', authenticated ? 'account' : 'local'] as const

/** The account's watchlist when a wallet is connected, otherwise this phone's. */
export function useWatchlist() {
  const { authenticated } = useAuth()
  return useQuery({
    queryKey: watchKey(authenticated),
    queryFn: async () => (authenticated ? api<{ items: WatchItem[] }>('/api/watchlist') : { items: await readLocalWatch() }),
    staleTime: authenticated ? undefined : Infinity,
  })
}

export function useToggleWatch() {
  const { authenticated } = useAuth()
  const qc = useQueryClient()
  const key = watchKey(authenticated)
  return useMutation({
    mutationFn: async (v: { kind: WatchKind; assetId: string; label?: string; on: boolean }) => {
      if (!authenticated) return writeLocalWatch(qc.getQueryData<{ items: WatchItem[] }>(key)?.items ?? [])
      return v.on
        ? api('/api/watchlist', { method: 'PUT', json: { kind: v.kind, assetId: v.assetId, label: v.label } })
        : api(`/api/watchlist/${v.kind}/${encodeURIComponent(v.assetId)}`, { method: 'DELETE' })
    },
    // Optimistic: flip the star immediately, roll back on failure.
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<{ items: WatchItem[] }>(key)
      const items = (prev?.items ?? []).filter((i) => !(i.kind === v.kind && i.assetId === v.assetId))
      if (v.on)
        items.unshift({ id: `tmp-${v.assetId}`, kind: v.kind, assetId: v.assetId, label: v.label ?? null, createdAt: new Date().toISOString() })
      qc.setQueryData(key, { items })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => authenticated && qc.invalidateQueries({ queryKey: key }),
  })
}

/** On sign-in, copy anything starred while signed out into the account, then clear the phone's copy. */
export function useMergeLocalWatchlist(authenticated: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!authenticated) return
    let cancelled = false
    void (async () => {
      const local = await readLocalWatch()
      if (!local.length || cancelled) return
      const results = await Promise.allSettled(
        local.map((i) => api('/api/watchlist', { method: 'PUT', json: { kind: i.kind, assetId: i.assetId, label: i.label ?? undefined } })),
      )
      // keep only what failed, so a later sign-in can try again
      const failed = local.filter((_, n) => results[n]!.status === 'rejected')
      await writeLocalWatch(failed)
      if (cancelled) return
      qc.invalidateQueries({ queryKey: watchKey(true) })
      qc.setQueryData(watchKey(false), { items: failed })
    })()
    return () => {
      cancelled = true
    }
  }, [authenticated, qc])
}

/* ── swaps on Solana (Jupiter) ──────────────────────────── */

export interface SwapToken {
  mint: string
  symbol: string
  decimals: number
  priceUSD: number | null
  icon: string | null
}

export interface SwapOrder {
  requestId: string
  /** "Market maker" for a JupiterZ fill (price guaranteed), otherwise the on-chain route. */
  route: string
  inputToken: SwapToken
  outputToken: SwapToken
  inAmount: string
  outAmount: string
  /** Least the wallet receives. */
  minOutAmount: string
  inUsd: number | null
  outUsd: number | null
  feeBps: number
  /** Jupiter pays the network fee. */
  gasless: boolean
  networkFeeLamports: number
  /** Unsigned Solana transaction, base64. */
  transaction: string
}

export interface SwapOrderParams {
  inputMint: string
  outputMint: string
  /** Smallest units of the input token. */
  amount: string
  taker: string
}

/** Refreshed every 15s: market-maker prices and the transaction's blockhash only hold briefly. */
export const useSwapOrder = (p: SwapOrderParams | null, paused: boolean) =>
  useQuery({
    queryKey: ['swap', 'order', p],
    enabled: !!p,
    staleTime: 10_000,
    refetchInterval: paused ? false : 15_000,
    retry: false,
    queryFn: () => api<SwapOrder>(`/api/swap/order${qs({ ...p! })}`),
  })

/** Hands the wallet-signed order transaction to Jupiter, which lands it. */
export const executeSwap = (signedTransaction: string, requestId: string) =>
  api<{ signature: string }>('/api/swap/execute', { method: 'POST', json: { signedTransaction, requestId } })

/* ── cross-chain (LI.FI) ─────────────────────────────────── */

export type BridgeChain = 'ETH' | 'BAS' | 'ARB' | 'OPT' | 'POL' | 'BSC'

export interface BridgeToken {
  address: string
  symbol: string
  decimals: number
  priceUSD: number | null
  logo: string | null
}

export interface BridgeQuote {
  id: string
  route: string
  routeLogo: string | null
  fromToken: BridgeToken
  toToken: BridgeToken
  fromAmount: string
  toAmount: string
  toAmountMin: string
  fromAmountUSD: number | null
  toAmountUSD: number | null
  feesUSD: number
  gasUSD: number
  durationSec: number | null
  /** Unsigned Solana transaction, base64. */
  transaction: string
}

export interface BridgeQuoteParams {
  toChain: BridgeChain
  fromToken: string
  toToken: string
  fromAmount: string
  fromAddress: string
  toAddress: string
  slippage: number
}

export const useBridgeQuote = (p: BridgeQuoteParams | null, paused: boolean) =>
  useQuery({
    queryKey: ['bridge', 'quote', p],
    enabled: !!p,
    staleTime: 15_000,
    refetchInterval: paused ? false : 25_000,
    retry: false,
    queryFn: () => api<BridgeQuote>(`/api/bridge/quote${qs({ ...p! })}`),
  })

export interface BridgeStatus {
  status: 'NOT_FOUND' | 'INVALID' | 'PENDING' | 'DONE' | 'FAILED'
  message: string | null
  receivingTx: string | null
  explorer: string
}

/** Polls until the transfer lands on the other chain (or fails). */
export const useBridgeStatus = (txHash: string | null, toChain: BridgeChain) =>
  useQuery({
    queryKey: ['bridge', 'status', txHash, toChain],
    enabled: !!txHash,
    refetchInterval: (q) => (q.state.data?.status === 'DONE' || q.state.data?.status === 'FAILED' ? false : 8_000),
    queryFn: () => api<BridgeStatus>(`/api/bridge/status${qs({ txHash: txHash!, toChain })}`),
  })

/** Balance of one token (or SOL) in a wallet, read straight from Solana. */
export const useWalletBalance = (owner: string | null, mint: string) =>
  useQuery({
    queryKey: ['wallet', 'balance', owner, mint],
    enabled: !!owner,
    staleTime: 15_000,
    queryFn: () => getBalance(owner!, mint),
  })

/** A token's Scaled UI multiplier, read from its mint. It changes only on dividends and splits. */
export const useTokenScale = (mint: string) =>
  useQuery({
    queryKey: ['token', 'scale', mint],
    staleTime: 60 * 60_000,
    queryFn: () => getScale(mint),
  })
