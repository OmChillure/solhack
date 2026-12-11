import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import type { Period } from '../../features/funds/chart'
import { SwapCard } from '../../features/rwa/SwapCard'
import { TokenInsights } from '../../features/rwa/TokenInsights'
import { useCoinChart, useCoinDetail } from '../../hooks/queries'
import { usdCompact, usdPrice } from '../../lib/format'
import { USDC_MINT } from '../../lib/solana'
import { BackBar } from '../../ui/AppBar'
import { LineChart } from '../../ui/charts'
import { AssetIcon, Change, Collapsible, ErrorNote, Line, Page, Row, Skeleton, StarButton, T } from '../../ui/core'

/** One token: its price, chart and, when it lives on Solana, a trade card. */
export default function TokenScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const coin = useCoinDetail(id)
  const [period, setPeriod] = useState<Period>('90')
  const chart = useCoinChart(id, period)
  const d = coin.data

  if (!d)
    return (
      <View style={{ flex: 1 }}>
        <BackBar />
        <Page>{coin.isError ? <ErrorNote error={coin.error} what="This token" onRetry={() => coin.refetch()} /> : <Skeleton height={420} />}</Page>
      </View>
    )

  const mint = d.platforms?.solana
  return (
    <View style={{ flex: 1 }}>
      <BackBar right={<StarButton kind="coin" assetId={d.id} label={d.name} />} />
      <Page onRefresh={() => coin.refetch()} refreshing={coin.isRefetching}>
        <View style={{ gap: 12 }}>
          <Row gap={12}>
            <AssetIcon src={d.image?.large} name={d.name} size={44} />
            <T size={26} w={600} style={{ flex: 1 }} numberOfLines={2}>{d.name}</T>
          </Row>
          <Row gap={10} style={{ alignItems: 'baseline' }}>
            <T size={30} w={600} num>{usdPrice(d.market_data.current_price.usd)}</T>
            <Change value={d.market_data.price_change_percentage_24h} size={15} />
          </Row>
        </View>
        <LineChart points={chart.data?.prices ?? []} period={period} onPeriod={setPeriod} unit="usd" loading={chart.isLoading} failed={chart.isError} />
        {mint && mint !== USDC_MINT && <SwapCard versions={[{ mint, coinId: d.id, symbol: d.symbol.toUpperCase(), issuer: d.name, image: d.image?.small }]} mint={mint} onPick={() => {}} />}
        <Collapsible title="Market data">
          <Line label="Market cap" value={usdCompact(d.market_data.market_cap.usd)} />
          <Line label="Volume 24h" value={usdCompact(d.market_data.total_volume.usd)} />
          <Line label="24h range" value={`${usdPrice(d.market_data.low_24h.usd)} – ${usdPrice(d.market_data.high_24h.usd)}`} />
        </Collapsible>
        <Collapsible title={`About ${d.symbol.toUpperCase()}`} sub="Checks, categories and news">
          <TokenInsights tokenId={d.id} />
        </Collapsible>
      </Page>
    </View>
  )
}
