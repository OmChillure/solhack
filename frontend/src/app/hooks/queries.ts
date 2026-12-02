import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, qs } from '../lib/api'
import type {
  AppUser,
  AssetType,
  Category,
  ChartResponse,
  CoinDetail,
  CoinMarket,
  HoldersResponse,
  OnchainToken,
  PoolsResponse,
  RwaDetail,
  RwaMarket,
  SearchResult,
  Ticker,
  Trade,
  WatchItem,
  WatchKind,
} from '../types'

const PAGE = 250

/* ── session ─────────────────────────────────────────────── */

/** Runs once per sign-in: verifies tokens server-side and upserts the Supabase user. */
export const useSessionSync = (enabled: boolean) =>
  useQuery({
    queryKey: ['session'],
    enabled,
    staleTime: Infinity,
    queryFn: () =>
      api<{ user: AppUser; wallets: string[]; profileSynced: boolean }>('/api/auth/sync', {
        method: 'POST',
        identity: true,
      }),
  })

/* ── RWA ─────────────────────────────────────────────────── */

export type RwaOrder = 'market_cap_desc' | 'volume_desc'

/** Tokenized RWAs, 250 per page, biggest first. `fetchNextPage` loads the long tail. */
export const useRwaMarkets = (assetType: AssetType | undefined, order: RwaOrder) =>
  useInfiniteQuery({
    queryKey: ['rwa', 'markets', assetType ?? 'all', order],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<RwaMarket[]>(
        `/api/rwa/markets${qs({
          asset_type: assetType,
          order,
          per_page: PAGE,
          page: pageParam,
          sparkline: true,
          price_change_percentage: '1h,24h,7d,30d',
        })}`,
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

export const useRwaChart = (id: string | null, days: string) =>
  useQuery({
    queryKey: ['rwa', 'chart', id, days],
    enabled: !!id,
    staleTime: 5 * 60_000,
    queryFn: () => api<ChartResponse>(`/api/rwa/${id}/chart${qs({ days })}`),
  })

export const useRwaTickers = (id: string | null) =>
  useQuery({
    queryKey: ['rwa', 'tickers', id],
    enabled: !!id,
    queryFn: () => api<{ name: string; tickers: Ticker[] }>(`/api/rwa/${id}/tickers${qs({ depth: true })}`),
  })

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

export const useCoinDetail = (id: string | null) =>
  useQuery({ queryKey: ['coins', 'detail', id], enabled: !!id, queryFn: () => api<CoinDetail>(`/api/coins/${id}`) })

export const useCoinChart = (id: string | null, days: string) =>
  useQuery({
    queryKey: ['coins', 'chart', id, days],
    enabled: !!id,
    staleTime: 5 * 60_000,
    queryFn: () => api<ChartResponse>(`/api/coins/${id}/chart${qs({ days })}`),
  })

export const useRwaCategories = () =>
  useQuery({
    queryKey: ['market', 'rwa-categories'],
    staleTime: 5 * 60_000,
    queryFn: () => api<Category[]>('/api/market/rwa-categories'),
  })

export const useSearch = (q: string) =>
  useQuery({
    queryKey: ['search', q],
    enabled: q.trim().length >= 2,
    staleTime: 5 * 60_000,
    queryFn: () => api<SearchResult>(`/api/market/search${qs({ q: q.trim() })}`),
  })

/* ── on-chain (Solana) ───────────────────────────────────── */

const SOL = '/api/onchain/networks/solana'

export const useRwaPools = (sort: string) =>
  useQuery({ queryKey: ['onchain', 'rwa-pools', sort], queryFn: () => api<PoolsResponse>(`/api/onchain/rwa-pools${qs({ sort })}`) })

export const useOnchainToken = (address: string | null) =>
  useQuery({
    queryKey: ['onchain', 'token', address],
    enabled: !!address,
    queryFn: () => api<OnchainToken>(`${SOL}/tokens/${address}`),
  })

export const useTokenPools = (address: string | null) =>
  useQuery({
    queryKey: ['onchain', 'pools', address],
    enabled: !!address,
    queryFn: () => api<PoolsResponse>(`${SOL}/tokens/${address}/pools`),
  })

export const usePoolTrades = (pool: string | null) =>
  useQuery({
    queryKey: ['onchain', 'trades', pool],
    enabled: !!pool,
    staleTime: 15_000,
    refetchInterval: 30_000,
    queryFn: () => api<{ data: Trade[] }>(`${SOL}/pools/${pool}/trades`),
  })

export const useTopHolders = (address: string | null) =>
  useQuery({
    queryKey: ['onchain', 'holders', address],
    enabled: !!address,
    staleTime: 5 * 60_000,
    queryFn: () => api<HoldersResponse>(`${SOL}/tokens/${address}/holders${qs({ holders: 10 })}`),
  })

/* ── watchlist ───────────────────────────────────────────── */

export const useWatchlist = () =>
  useQuery({ queryKey: ['watchlist'], queryFn: () => api<{ items: WatchItem[] }>('/api/watchlist') })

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
