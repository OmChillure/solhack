import { router } from 'expo-router'
import { memo, useCallback, useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, TextInput, View } from 'react-native'
import { useCoinsByIds, useRwaByIds, useRwaMarkets, useWatchlist } from '../../hooks/queries'
import { useAuth } from '../../hooks/useAuth'
import { TYPE_LABEL } from '../../lib/constants'
import { usdPrice } from '../../lib/format'
import type { AssetType, WatchKind } from '../../types'
import { Sparkline } from '../../ui/charts'
import { AssetIcon, Btn, Change, ErrorNote, Faint, font, Icon, Muted, Row, Segmented, Skeleton, StarButton, T } from '../../ui/core'
import { useColors } from '../../ui/theme'

type Filter = 'all' | AssetType | 'watchlist'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'stock', label: 'Stocks' },
  { value: 'etf', label: 'ETFs' },
  { value: 'commodity', label: 'Commodities' },
  { value: 'watchlist', label: 'Watchlist' },
]

interface Item {
  kind: Extract<WatchKind, 'rwa' | 'coin'>
  id: string
  name: string
  sub: string
  image: string
  price: number | null | undefined
  change: number | null | undefined
  spark: number[] | undefined
}

/** Every tokenized stock, ETF and commodity, biggest first, plus the watchlist. */
export default function AssetsScreen() {
  const c = useColors()
  const { authenticated } = useAuth()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const watching = filter === 'watchlist'

  const q = useRwaMarkets(filter === 'all' || watching ? undefined : filter, 'market_cap_desc')
  const wl = useWatchlist()
  const ids = (kind: WatchKind) => (watching ? (wl.data?.items ?? []).filter((i) => i.kind === kind).map((i) => i.assetId).sort() : [])
  const rwaIds = ids('rwa')
  const coinIds = ids('coin')
  const rwas = useRwaByIds(rwaIds)
  const coins = useCoinsByIds(coinIds)

  const items = useMemo<Item[]>(() => {
    const rwaRows = watching ? (rwas.data ?? []) : (q.data?.pages.flat() ?? [])
    const list: Item[] = rwaRows.map((r) => ({ kind: 'rwa', id: r.id, name: r.name, sub: `${r.symbol.toUpperCase()} · ${TYPE_LABEL[r.asset_type] ?? ''}`, image: r.image, price: r.tokenized_market_data?.current_price, change: r.tokenized_market_data?.price_change_percentage_24h, spark: r.tokenized_market_data?.sparkline_in_7d?.price }))
    if (watching) for (const m of coins.data ?? []) list.push({ kind: 'coin', id: m.id, name: m.name, sub: m.symbol.toUpperCase(), image: m.image, price: m.current_price, change: m.price_change_percentage_24h, spark: m.sparkline_in_7d?.price })
    const f = search.trim().toLowerCase()
    return f ? list.filter((r) => r.name.toLowerCase().includes(f) || r.sub.toLowerCase().includes(f)) : list
  }, [watching, rwas.data, coins.data, q.data, search])

  const pending = watching ? wl.isPending || (rwaIds.length > 0 && rwas.isPending) || (coinIds.length > 0 && coins.isPending) : q.isPending
  const error = watching ? (wl.error ?? rwas.error ?? coins.error) : q.error
  const refresh = () => (watching ? (void wl.refetch(), void rwas.refetch()) : void q.refetch())
  const render = useCallback(({ item }: { item: Item }) => <AssetRow a={item} />, [])

  return (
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
        <View style={{ padding: 16, gap: 12 }}>
          <Row style={{ height: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.hair, backgroundColor: c.surface }}>
            <Icon name="search" size={18} color={c.text3} />
            <TextInput value={search} onChangeText={setSearch} placeholder="Search assets…" placeholderTextColor={c.text3} autoCorrect={false} accessibilityLabel="Search assets by name or ticker" style={{ flex: 1, padding: 0, fontFamily: font(400), fontSize: 15, color: c.text }} />
          </Row>
          <Segmented value={filter} options={FILTERS} onChange={setFilter} label="Asset type" />
          {watching && <Faint>{authenticated ? 'Saved to your account.' : 'Saved on this phone. Sign in to keep it on every device.'}</Faint>}
        </View>
      }
      ListEmptyComponent={
        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          {error ? (
            <ErrorNote error={error} what="Assets" onRetry={refresh} />
          ) : pending ? (
            Array.from({ length: 8 }, (_, i) => <Skeleton key={i} height={56} />)
          ) : (
            <Muted style={{ textAlign: 'center', paddingVertical: 32 }}>{search ? `No assets match “${search}”.` : watching ? 'Nothing here yet. Tap the star next to any asset to track it.' : 'No assets.'}</Muted>
          )}
        </View>
      }
      ListFooterComponent={!watching && q.hasNextPage && items.length > 0 ? <Btn kind="ghost" label={q.isFetchingNextPage ? 'Loading…' : 'Load 250 more'} disabled={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} style={{ margin: 16 }} /> : null}
    />
  )
}

const AssetRow = memo(function AssetRow({ a }: { a: Item }) {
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
        <Change value={a.change} size={12} />
      </View>
    </Pressable>
  )
})
