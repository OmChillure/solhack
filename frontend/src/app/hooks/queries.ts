import { usePrivy } from '@privy-io/react-auth'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, qs } from '../lib/api'
import type {
  AppUser,
  LinkedWallet,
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
      api<{ user: AppUser; wallets: LinkedWallet[]; profileSynced: boolean }>('/api/auth/sync', {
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
      api<RwaMarket[]>(`/api/rwa/markets${qs({ ids: ids.join(','), sparkline: true, price_change_percentage: '7d' })}`),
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
      api<CoinMarket[]>(`/api/coins/markets${qs({ ids: ids.join(','), sparkline: true, price_change_percentage: '7d' })}`),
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

/** Only fetched once a wallet is connected; signed out it is simply empty. */
export function useWatchlist() {
  const { authenticated } = usePrivy()
  return useQuery({ queryKey: ['watchlist'], enabled: authenticated, queryFn: () => api<{ items: WatchItem[] }>('/api/watchlist') })
}

export function useToggleWatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { kind: WatchKind; assetId: string; label?: string; on: boolean }) =>
      v.on
        ? api('/api/watchlist', { method: 'PUT', json: { kind: v.kind, assetId: v.assetId, label: v.label } })
        : api(`/api/watchlist/${v.kind}/${encodeURIComponent(v.assetId)}`, { method: 'DELETE' }),
    // Optimistic: flip the star immediately, roll back on failure.
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: ['watchlist'] })
      const prev = qc.getQueryData<{ items: WatchItem[] }>(['watchlist'])
      const items = (prev?.items ?? []).filter((i) => !(i.kind === v.kind && i.assetId === v.assetId))
      if (v.on)
        items.unshift({ id: `tmp-${v.assetId}`, kind: v.kind, assetId: v.assetId, label: v.label ?? null, createdAt: new Date().toISOString() })
      qc.setQueryData(['watchlist'], { items })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(['watchlist'], ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['watchlist'] }),
  })
}
