import { router } from 'expo-router'
import { useMemo, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useRwaMarkets } from '../../hooks/queries'
import { usdCompact, usdPrice } from '../../lib/format'
import type { RwaMarket } from '../../types'
import { AssetIcon, Badge, Change, Faint, Panel, Row, Skeleton, T } from '../../ui/core'

const md = (r: RwaMarket) => r.tokenized_market_data
const top = (rows: RwaMarket[], by: (r: RwaMarket) => number | null | undefined) =>
  rows
    .filter((r) => by(r) != null && Number.isFinite(by(r)))
    .sort((a, b) => by(b)! - by(a)!)
    .slice(0, 2)

/** Three cards at the top of Assets, two rows each: biggest 24h gainers, most traded, largest. */
export function Highlights() {
  const q = useRwaMarkets(undefined, 'market_cap_desc')
  const rows = useMemo(() => q.data?.pages[0] ?? [], [q.data])
  // Ignore thinly traded tokens, whose 24h moves are mostly noise.
  const traded = useMemo(() => rows.filter((r) => (md(r)?.total_volume ?? 0) >= 50_000), [rows])

  if (q.isError) return null
  const cards: { title: string; chip?: string; list: RwaMarket[]; right: (r: RwaMarket) => ReactNode }[] = [
    { title: 'Top gainers', chip: '24H', list: top(traded, (r) => md(r)?.price_change_percentage_24h), right: (r) => <Change value={md(r)?.price_change_percentage_24h} size={12} /> },
    { title: 'Most traded', chip: '24H', list: top(rows, (r) => md(r)?.total_volume), right: (r) => <Faint num>Vol {usdCompact(md(r)?.total_volume)}</Faint> },
    { title: 'Largest', list: top(rows, (r) => md(r)?.market_cap), right: (r) => <Faint num>Cap {usdCompact(md(r)?.market_cap)}</Faint> },
  ]
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }} accessibilityLabel="Market highlights">
      {cards.map((x) => (
        <Panel key={x.title} style={{ width: 284, gap: 6 }}>
          <Row>
            <T size={15} w={600}>{x.title}</T>
            {x.chip && <Badge label={x.chip} />}
          </Row>
          {q.isPending ? (
            <Skeleton height={104} />
          ) : (
            x.list.map((r) => (
              <Pressable key={r.id} onPress={() => router.push({ pathname: '/asset/[id]', params: { id: r.id } })} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, opacity: pressed ? 0.6 : 1 })}>
                <AssetIcon src={r.image} name={r.name} size={32} />
                <View style={{ flex: 1 }}>
                  <T w={500} numberOfLines={1}>{r.name}</T>
                  <Faint>{r.symbol.toUpperCase()}</Faint>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T w={600} num>{usdPrice(md(r)?.current_price)}</T>
                  {x.right(r)}
                </View>
              </Pressable>
            ))
          )}
        </Panel>
      ))}
    </ScrollView>
  )
}
