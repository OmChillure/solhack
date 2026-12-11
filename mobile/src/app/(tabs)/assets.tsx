import { router, useLocalSearchParams } from 'expo-router'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, TextInput, View } from 'react-native'
import { Announcements } from '../../features/home/Announcements'
import { Highlights } from '../../features/home/Highlights'
import { useCoinsByIds, useRwaByIds, useRwaMarkets, useWatchlist, type RwaOrder } from '../../hooks/queries'
import { useAuth } from '../../hooks/useAuth'
import { TYPE_LABEL } from '../../lib/constants'
import { usdCompact, usdPrice } from '../../lib/format'
import type { AssetType, CoinMarket, RwaMarket, WatchKind } from '../../types'
import { Sparkline } from '../../ui/charts'
import { AssetIcon, Btn, Change, ErrorNote, Faint, font, Icon, Muted, Row, Segmented, Sheet, Skeleton, StarButton, T } from '../../ui/core'
import { useColors } from '../../ui/theme'

type Filter = 'all' | AssetType | 'watchlist'

const ORDERS: { value: RwaOrder; label: string }[] = [
  { value: 'market_cap_desc', label: 'By market cap' },
  { value: 'volume_desc', label: 'By volume' },
]

const SORTS = [
  { key: 'rank', label: 'Default order' },
  { key: 'price', label: 'Price' },
  { key: 'h1', label: '1h change' },
  { key: 'h24', label: '24h change' },
  { key: 'd7', label: '7d change' },
  { key: 'mcap', label: 'Market cap' },
  { key: 'vol', label: 'Volume 24h' },
] as const
type SortKey = (typeof SORTS)[number]['key']
type Figure = Exclude<SortKey, 'rank'>

interface Item extends Record<Figure, number | null | undefined> {
  kind: Extract<WatchKind, 'rwa' | 'coin'>
  id: string
  name: string
  sub: string
  image: string
  spark: number[] | undefined
}

const fromRwa = (r: RwaMarket): Item => {
  const m = r.tokenized_market_data
  return { kind: 'rwa', id: r.id, name: r.name, sub: `${r.symbol.toUpperCase()} · ${TYPE_LABEL[r.asset_type] ?? ''}`, image: r.image, price: m?.current_price, h1: m?.price_change_percentage_1h_in_currency, h24: m?.price_change_percentage_24h, d7: m?.price_change_percentage_7d_in_currency, mcap: m?.market_cap, vol: m?.total_volume, spark: m?.sparkline_in_7d?.price }
}
const fromCoin = (m: CoinMarket): Item => ({ kind: 'coin', id: m.id, name: m.name, sub: `${m.symbol.toUpperCase()} · Token`, image: m.image, price: m.current_price, h1: null, h24: m.price_change_percentage_24h, d7: m.price_change_percentage_7d_in_currency, mcap: m.market_cap, vol: m.total_volume, spark: m.sparkline_in_7d?.price })

/** Every tokenized stock, ETF and commodity, plus the watchlist: search, filter and sort. */
export default function AssetsScreen() {
  const c = useColors()
  const { authenticated } = useAuth()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [order, setOrder] = useState<RwaOrder>('market_cap_desc')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'rank', dir: 1 })
  const [sorting, setSorting] = useState(false)
  const watching = filter === 'watchlist'

  // The banner's "Open your watchlist" arrives here as ?list=watchlist.
  const { list } = useLocalSearchParams<{ list?: string }>()
  useEffect(() => {
    if (list !== 'watchlist') return
    setFilter('watchlist')
    router.setParams({ list: undefined })
  }, [list])

  const q = useRwaMarkets(filter === 'all' || watching ? undefined : filter, order)
  const wl = useWatchlist()
  const ids = (kind: WatchKind) => (watching ? (wl.data?.items ?? []).filter((i) => i.kind === kind).map((i) => i.assetId).sort() : [])
  const rwaIds = ids('rwa')
  const coinIds = ids('coin')
  const rwas = useRwaByIds(rwaIds)
  const coins = useCoinsByIds(coinIds)

  const all = useMemo<Item[]>(() => (watching ? [...(rwas.data ?? []).map(fromRwa), ...(coins.data ?? []).map(fromCoin)] : (q.data?.pages.flat() ?? []).map(fromRwa)), [watching, rwas.data, coins.data, q.data])
  const items = useMemo(() => {
    const f = search.trim().toLowerCase()
    const found = f ? all.filter((r) => r.name.toLowerCase().includes(f) || r.sub.toLowerCase().includes(f)) : all
    const { key, dir } = sort
    if (key === 'rank') return dir === 1 ? found : [...found].reverse()
    return [...found].sort((a, b) => {
      const av = a[key]
      const bv = b[key]
      if (av == null) return 1 // no figure: always last
      if (bv == null) return -1
      return (av - bv) * dir
    })
  }, [all, search, sort])

  const pending = watching ? wl.isPending || (rwaIds.length > 0 && rwas.isPending) || (coinIds.length > 0 && coins.isPending) : q.isPending
  const error = watching ? (wl.error ?? rwas.error ?? coins.error) : q.error
  const refresh = () => {
    if (!watching) return void q.refetch()
    void wl.refetch()
    if (rwaIds.length) void rwas.refetch()
    if (coinIds.length) void coins.refetch()
  }
  const starred = wl.data?.items.length
  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'stock', label: 'Stocks' },
    { value: 'etf', label: 'ETFs' },
    { value: 'commodity', label: 'Commodities' },
    { value: 'watchlist', label: starred ? `★ Watchlist ${starred}` : '★ Watchlist' },
  ]
  // Each row shows its price and the figure the list is sorted by; 24h otherwise.
  const figure: Figure = sort.key === 'rank' || sort.key === 'price' ? 'h24' : sort.key
  const render = useCallback(({ item }: { item: Item }) => <AssetRow a={item} figure={figure} />, [figure])
  const pickSort = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? ((s.dir * -1) as 1 | -1) : key === 'rank' ? 1 : -1 }))
  const arrow = sort.dir === 1 ? '↑' : '↓'

  return (
    <>
      <FlatList
        data={items}
        keyExtractor={(a) => `${a.kind}:${a.id}`}
        renderItem={render}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={watching ? wl.isRefetching : q.isRefetching && !q.isFetchingNextPage} onRefresh={refresh} colors={[c.accent]} progressBackgroundColor={c.surface2} />}
        ListHeaderComponent={
          <View style={{ padding: 16, gap: 14 }}>
            <Announcements />
            {filter === 'all' && !search && <Highlights />}
            <Row style={{ height: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.hair, backgroundColor: c.surface }}>
              <Icon name="search" size={18} color={c.text3} />
              <TextInput value={search} onChangeText={setSearch} placeholder="Search assets…" placeholderTextColor={c.text3} autoCorrect={false} accessibilityLabel="Search assets by name or ticker" style={{ flex: 1, padding: 0, fontFamily: font(400), fontSize: 15, color: c.text }} />
            </Row>
            <Segmented value={filter} options={filters} onChange={setFilter} label="Asset type" />
            <Row between>
              <Faint style={{ flex: 1 }}>{watching ? (authenticated ? 'Saved to your account.' : 'Saved on this phone. Sign in to keep it on every device.') : all.length ? `${all.length} loaded${search ? ` · ${items.length} match` : ''}` : ''}</Faint>
              <Pressable onPress={() => setSorting(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 99, backgroundColor: c.surface2 }}>
                <T size={13} w={500}>{sort.key === 'rank' && sort.dir === 1 ? 'Sort' : `${SORTS.find((s) => s.key === sort.key)!.label} ${arrow}`}</T>
                <Icon name="chevron" size={13} color={c.text3} />
              </Pressable>
            </Row>
          </View>
        }
        ListEmptyComponent={
          <View style={{ paddingHorizontal: 16, gap: 10 }}>
            {error ? (
              <ErrorNote error={error} what={watching ? 'Your watchlist' : 'Assets'} onRetry={refresh} />
            ) : pending ? (
              Array.from({ length: 8 }, (_, i) => <Skeleton key={i} height={56} />)
            ) : (
              <Muted style={{ textAlign: 'center', paddingVertical: 32 }}>{search ? `No assets match “${search}”.` : watching ? 'Nothing here yet. Tap the star next to any asset to track it.' : 'No assets.'}</Muted>
            )}
          </View>
        }
        ListFooterComponent={!watching && q.hasNextPage && items.length > 0 ? <Btn kind="ghost" label={q.isFetchingNextPage ? 'Loading…' : 'Load 250 more'} disabled={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} style={{ margin: 16 }} /> : null}
      />
      {sorting && (
        <Sheet title="Sort" onClose={() => setSorting(false)}>
          {!watching && (
            <View style={{ gap: 8 }}>
              <Faint size={13}>Load assets</Faint>
              <Segmented value={order} options={ORDERS} onChange={setOrder} label="Load order" />
            </View>
          )}
          <View>
            <Faint size={13}>Sort by (tap again to reverse)</Faint>
            {SORTS.map((s) => (
              <Pressable key={s.key} onPress={() => pickSort(s.key)} accessibilityRole="radio" accessibilityState={{ checked: s.key === sort.key }} style={{ flexDirection: 'row', alignItems: 'center', height: 46 }}>
                <T size={15} w={s.key === sort.key ? 600 : 400} style={{ flex: 1 }}>{s.label}</T>
                {s.key === sort.key && <T size={16} w={600}>{arrow}</T>}
              </Pressable>
            ))}
          </View>
          <Btn label="Done" onPress={() => setSorting(false)} />
        </Sheet>
      )}
    </>
  )
}

const AssetRow = memo(function AssetRow({ a, figure }: { a: Item; figure: Figure }) {
  const c = useColors()
  return (
    <Pressable
      onPress={() => (a.kind === 'rwa' ? router.push({ pathname: '/asset/[id]', params: { id: a.id } }) : router.push({ pathname: '/token/[id]', params: { id: a.id } }))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 8, paddingRight: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.hair, backgroundColor: pressed ? c.surface2 : 'transparent' })}
    >
      <StarButton kind={a.kind} assetId={a.id} label={a.name} />
      <AssetIcon src={a.image} name={a.name} size={34} />
      <View style={{ flex: 1 }}>
        <T w={500} numberOfLines={1}>{a.name}</T>
        <Faint>{a.sub}</Faint>
      </View>
      <Sparkline prices={a.spark} />
      <View style={{ minWidth: 80, alignItems: 'flex-end' }}>
        <T w={600} num>{usdPrice(a.price)}</T>
        {figure === 'mcap' || figure === 'vol' ? (
          <Faint num>{figure === 'mcap' ? 'Cap' : 'Vol'} {usdCompact(a[figure])}</Faint>
        ) : (
          <Row gap={4}>
            {figure !== 'h24' && <Faint size={11}>{figure === 'h1' ? '1h' : '7d'}</Faint>}
            <Change value={a[figure]} size={12} />
          </Row>
        )}
      </View>
    </Pressable>
  )
})
