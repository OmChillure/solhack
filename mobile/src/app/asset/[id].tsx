import { useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useSparklines, type Period } from '../../features/funds/chart'
import { SwapCard, type SwapTarget } from '../../features/rwa/SwapCard'
import { TokenInsights } from '../../features/rwa/TokenInsights'
import { useCoinChart, useRwaDetail, useTokenPrices } from '../../hooks/queries'
import { useAuth } from '../../hooks/useAuth'
import { TYPE_LABEL } from '../../lib/constants'
import { usdCompact, usdPrice } from '../../lib/format'
import type { CoinMarket, RwaDetail } from '../../types'
import { BackBar } from '../../ui/AppBar'
import { LineChart, Sparkline } from '../../ui/charts'
import { AssetIcon, Badge, Change, Chip, Collapsible, ErrorNote, Faint, Line, Muted, Note, Page, Panel, PanelHead, Row, SignInGate, Skeleton, StarButton, T } from '../../ui/core'
import { useColors } from '../../ui/theme'

type Token = NonNullable<RwaDetail['tokens']>[number]
type Version = { token: Token; market: CoinMarket; best: boolean }

/**
 * Every Solana version of the asset with a price, most traded first. "Most for your money" goes to
 * the cheapest among liquid versions (1%+ of the top volume) priced within 3% of the median, since
 * some versions track a different unit (gold per gram vs per ounce).
 */
function useVersions(tokens: Token[]) {
  const prices = useTokenPrices(tokens.map((t) => t.id).slice(0, 100), 'usd')
  const versions = useMemo<Version[]>(() => {
    const byId = new Map((prices.data ?? []).map((m) => [m.id, m]))
    const list = tokens
      .flatMap((token) => {
        const market = byId.get(token.id)
        return market?.current_price ? [{ token, market }] : []
      })
      .sort((a, b) => (b.market.total_volume ?? 0) - (a.market.total_volume ?? 0))
    const top = list[0]?.market.total_volume ?? 0
    const liquid = list.filter((r) => (r.market.total_volume ?? 0) >= top * 0.01)
    const sorted = liquid.map((r) => r.market.current_price!).sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0
    const comparable = liquid.filter((r) => Math.abs(r.market.current_price! / median - 1) <= 0.03)
    const best = comparable.reduce<(typeof list)[number] | undefined>((acc, r) => (!acc || r.market.current_price! < acc.market.current_price! ? r : acc), undefined)
    return list.map((r) => ({ ...r, best: r === best && comparable.length > 1 }))
  }, [prices.data, tokens])
  return { versions, prices }
}

const issuerOf = (t: Token) => t.issuer_details?.name ?? t.name

export default function AssetScreen() {
  const { authenticated } = useAuth()
  if (authenticated) return <Asset />
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Assets" />
      <SignInGate what="this asset">{null}</SignInGate>
    </View>
  )
}

function Asset() {
  const c = useColors()
  const { id } = useLocalSearchParams<{ id: string }>()
  const detail = useRwaDetail(id)
  const [picked, setPicked] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('90')

  // Only Solana versions are shown anywhere on this page.
  const tokens = useMemo(() => (detail.data?.tokens ?? []).filter((t) => t.platforms?.solana), [detail.data])
  const { versions, prices } = useVersions(tokens)
  const sparks = useSparklines(versions.map((v) => v.token.id))

  // The chart, headline and buy box follow one version: the picked one, else the best priced, else the most traded.
  const current = versions.find((v) => v.token.id === picked) ?? versions.find((v) => v.best) ?? versions[0]
  const chart = useCoinChart(current?.token.id ?? null, period)
  const d = detail.data

  if (!d)
    return (
      <View style={{ flex: 1 }}>
        <BackBar title="Assets" />
        <Page>{detail.isError ? <ErrorNote error={detail.error} what="This asset" onRetry={() => detail.refetch()} /> : <Skeleton height={420} />}</Page>
      </View>
    )

  const m = d.tokenized_market_data
  const points = chart.data?.prices ?? []
  const first = points[0]?.[1]
  const last = points.at(-1)?.[1]
  const change = period === '1' ? (current?.market.price_change_percentage_24h ?? m?.price_change_percentage_24h) : first && last ? (last / first - 1) * 100 : null
  const targets: SwapTarget[] = versions.map((v) => ({ mint: v.token.platforms!.solana!, coinId: v.token.id, symbol: v.token.symbol.toUpperCase(), issuer: issuerOf(v.token), image: v.market.image }))
  const mint = current?.token.platforms?.solana

  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Assets" right={<StarButton kind="rwa" assetId={d.id} label={d.name} />} />
      <Page onRefresh={() => (void detail.refetch(), void prices.refetch())} refreshing={detail.isRefetching}>
        <View style={{ gap: 12 }}>
          <Row gap={12}>
            <AssetIcon src={d.image?.large} name={d.name} size={44} />
            <T size={26} w={600} style={{ flex: 1 }} numberOfLines={2}>{d.name}</T>
          </Row>
          <Row gap={10} style={{ alignItems: 'baseline' }}>
            <T size={30} w={600} num>{usdPrice(current?.market.current_price ?? m?.current_price)}</T>
            <Change value={change} size={15} />
          </Row>
          <Row wrap gap={6}>
            <Chip label={d.symbol.toUpperCase()} />
            <Chip label={TYPE_LABEL[d.asset_type]} />
            {versions.length > 0 && <Chip label={versions.length === 1 ? '1 version on Solana' : `${versions.length} versions on Solana`} />}
          </Row>
        </View>

        {!tokens.length ? <Note>{`No Solana version of ${d.name} yet.`}</Note> : <LineChart points={points} period={period} onPeriod={setPeriod} unit="usd" loading={chart.isLoading || prices.isPending} failed={chart.isError} />}

        {targets.length > 0 && mint && <SwapCard versions={targets} mint={mint} best={versions.find((v) => v.best)?.token.platforms?.solana} onPick={(x) => setPicked(versions.find((v) => v.token.platforms?.solana === x)?.token.id ?? null)} />}

        {prices.isError ? (
          <ErrorNote error={prices.error} what="Token prices" onRetry={() => prices.refetch()} />
        ) : versions.length > 0 ? (
          <Panel flush>
            <PanelHead title="Versions on Solana" count={versions.length} />
            {versions.map((v) => (
              <Pressable key={v.token.id} onPress={() => setPicked(v.token.id)} accessibilityState={{ selected: v === current }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.hair, backgroundColor: v === current ? c.surface2 : 'transparent' }}>
                <AssetIcon src={v.market.image} name={v.token.name} size={30} />
                <View style={{ flex: 1 }}>
                  <T w={500} numberOfLines={1}>{issuerOf(v.token)}</T>
                  <Faint num>{v.token.symbol.toUpperCase()} · {usdCompact(v.market.total_volume)} vol</Faint>
                  {v.best && <Badge label="Most for your money" tone="best" />}
                </View>
                <Sparkline prices={sparks.data?.get(v.token.id)} />
                <View style={{ minWidth: 76, alignItems: 'flex-end' }}>
                  <T w={500} num>{usdPrice(v.market.current_price)}</T>
                  <Change value={v.market.price_change_percentage_24h} size={12} />
                </View>
              </Pressable>
            ))}
          </Panel>
        ) : tokens.length && !prices.isPending ? (
          <Note>{`No tradeable Solana version of ${d.name} is listed yet.`}</Note>
        ) : null}

        <Collapsible title="Market data" sub="All tokenized versions together">
          <Line label="Tokenized market cap" value={usdCompact(m?.market_cap)} />
          <Line label="Volume 24h" value={usdCompact(m?.total_volume)} />
          <Line label="24h range" value={`${usdPrice(m?.low_24h)} – ${usdPrice(m?.high_24h)}`} />
          <Line label="Versions on Solana" value={String(tokens.length)} />
        </Collapsible>

        {current && (
          <Collapsible title={`About ${current.token.symbol.toUpperCase()}`} sub={`${issuerOf(current.token)}’s token: checks, categories and news`}>
            <TokenInsights tokenId={current.token.id} />
          </Collapsible>
        )}

        <Muted size={12}>Not financial advice. Tokenized stocks track the share price; they are not the shares themselves. Prices from the CoinGecko API.</Muted>
      </Page>
    </View>
  )
}
