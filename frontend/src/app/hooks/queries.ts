import { usePrivy } from '@privy-io/react-auth'
import { useEffect } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, qs } from '../lib/api'
import type {
  AppUser,
  PlatformWallet,
  AssetType,
  Category,
  ChartResponse,
  CoinDetail,
  CoinMarket,
  NewsItem,
  OhlcvResponse,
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
      api<{ user: AppUser; platformWallet: PlatformWallet | null; profileSynced: boolean }>('/api/auth/sync', {
        method: 'POST',
        identity: true,
      }),
  })

/** The signed-in user's account record (for the profile page). */
export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ user: AppUser; session: { expiresAt: number }; platformWallet: PlatformWallet | null }>('/api/auth/me'),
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

export const useCategoryMarkets = (category: string) =>
  useQuery({
    queryKey: ['coins', 'markets', category],
    queryFn: () =>
      api<CoinMarket[]>(
        `/api/coins/markets${qs({ category, per_page: 250, sparkline: true, price_change_percentage: '24h,7d' })}`,
      ),
  })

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
    queryFn: () => api<CoinMarket[]>(`/api/coins/markets${qs({ ids: ids.join(','), vs_currency: currency, per_page: 250 })}`),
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

export type Timeframe = '5m' | '15m' | '1h' | '4h' | '1d'

export const useCoinOhlcv = (id: string | null, tf: Timeframe) =>
  useQuery({
    queryKey: ['coins', 'ohlcv', id, tf],
    enabled: !!id,
    queryFn: () => api<OhlcvResponse>(`/api/coins/${id}/ohlcv${qs({ tf })}`),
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
export const useRwaCategories = () =>
  useQuery({
    queryKey: ['market', 'rwa-categories'],
    staleTime: 5 * 60_000,
    queryFn: () => api<Category[]>('/api/public/market/rwa-categories', { anon: true }),
  })

/* ── watchlist ───────────────────────────────────────────── */

/** Signed out, the watchlist lives in this browser; connecting a wallet moves it to the account. */
const LOCAL_WATCH = 'tape-watchlist'
const readLocalWatch = (): WatchItem[] => {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_WATCH) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
const writeLocalWatch = (items: WatchItem[]) => {
  try {
    if (items.length) localStorage.setItem(LOCAL_WATCH, JSON.stringify(items))
    else localStorage.removeItem(LOCAL_WATCH)
  } catch {
    /* storage full or blocked: the star still flips for this visit */
  }
}
const watchKey = (authenticated: boolean) => ['watchlist', authenticated ? 'account' : 'local'] as const

/** The account's watchlist when a wallet is connected, otherwise this browser's. */
export function useWatchlist() {
  const { authenticated } = usePrivy()
  return useQuery({
    queryKey: watchKey(authenticated),
    queryFn: async () => (authenticated ? api<{ items: WatchItem[] }>('/api/watchlist') : { items: readLocalWatch() }),
    staleTime: authenticated ? undefined : Infinity,
  })
}

export function useToggleWatch() {
  const { authenticated } = usePrivy()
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

/** On sign-in, copy anything starred while signed out into the account, then clear the browser's copy. */
export function useMergeLocalWatchlist(authenticated: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!authenticated) return
    const local = readLocalWatch()
    if (!local.length) return
    let cancelled = false
    Promise.allSettled(
      local.map((i) => api('/api/watchlist', { method: 'PUT', json: { kind: i.kind, assetId: i.assetId, label: i.label ?? undefined } })),
    ).then((results) => {
      if (cancelled) return
      // keep only what failed, so a later sign-in can try again
      writeLocalWatch(local.filter((_, n) => results[n]!.status === 'rejected'))
      qc.invalidateQueries({ queryKey: watchKey(true) })
      qc.setQueryData(watchKey(false), { items: readLocalWatch() })
    })
    return () => {
      cancelled = true
    }
  }, [authenticated, qc])
}
