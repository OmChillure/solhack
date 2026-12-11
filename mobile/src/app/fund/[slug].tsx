import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useFund, type FundHolding } from '../../features/funds/api'
import { useFundChart, useSparklines, type Period } from '../../features/funds/chart'
import { FundTradeCard } from '../../features/funds/FundTradeCard'
import { ISSUER_LABEL, pctOf } from '../../features/funds/format'
import { MoveLine } from '../../features/funds/parts'
import { usdPrice } from '../../lib/format'
import { BackBar } from '../../ui/AppBar'
import { LineChart, Sparkline } from '../../ui/charts'
import { AssetIcon, Btn, Change, Chip, Collapsible, ErrorNote, Faint, Muted, Note, Page, Panel, PanelHead, Row, Skeleton, T, TextLink } from '../../ui/core'
import { useColors } from '../../ui/theme'

const REBALANCE_LABEL = { in: 'Added', out: 'Removed', up: 'Raised', down: 'Cut' } as const
const PERIOD_LABEL: Record<Period, string> = { '1': 'Today', '90': 'Past 3 months', '365': 'Past year' }

export default function FundScreen() {
  const c = useColors()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const fund = useFund(slug)
  const [period, setPeriod] = useState<Period>('365')
  const [all, setAll] = useState(false)
  const sparks = useSparklines((fund.data?.holdings ?? []).flatMap((h) => (h.coinId ? [h.coinId] : [])))
  const chart = useFundChart(slug, period, fund.data?.holdings ?? [])
  const f = fund.data

  if (!f)
    return (
      <View style={{ flex: 1 }}>
        <BackBar title="Funds" />
        <Page>{fund.isError ? <ErrorNote error={fund.error} what="This fund" onRetry={() => fund.refetch()} /> : <Skeleton height={420} />}</Page>
      </View>
    )

  const src = f.sources[0]
  // The period's figure; when the backend has none (too little stock history), where the chart line ends.
  const headline = { '1': f.change24h, '90': f.change90d, '365': f.change365d }[period] ?? chart.data?.points.at(-1)?.[1] ?? null

  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Funds" />
      <Page onRefresh={() => fund.refetch()} refreshing={fund.isRefetching}>
        {!f.listed && f.reason && <Note>{`Not listed today. ${f.reason}. It returns automatically once it passes the listing rules again.`}</Note>}

        <View style={{ gap: 10 }}>
          <T size={28} w={600}>{f.name}</T>
          <Row gap={8}>
            <Change value={headline} size={20} w={600} />
            <Faint size={13}>{PERIOD_LABEL[period]}</Faint>
          </Row>
          <Muted size={15}>{f.tagline}</Muted>
          <Row wrap gap={6}>
            <Chip label={`${f.holdingsCount} stocks`} />
            {src && <Chip label={`Copies ${src.fund}`} />}
            <Chip label={`Via ${f.issuers.map((i) => ISSUER_LABEL[i]).join(', ')}`} />
          </Row>
        </View>

        <LineChart points={chart.data?.points ?? []} period={period} onPeriod={setPeriod} unit="pct" loading={chart.isLoading} failed={chart.isError} />

        <FundTradeCard key={f.slug} slug={f.slug} listed={f.listed} minWeight={Math.min(...f.holdings.map((h) => h.weight))} />

        <Panel flush>
          <PanelHead title="Holdings" count={f.holdings.length} />
          {(all ? f.holdings : f.holdings.slice(0, 10)).map((h) => <Holding key={h.mint} h={h} spark={h.coinId ? sparks.data?.get(h.coinId) : undefined} />)}
          {f.holdings.length > 10 && <Btn kind="ghost" size="sm" label={all ? 'Show top 10' : `Show all ${f.holdings.length}`} onPress={() => setAll((v) => !v)} style={{ margin: 12 }} />}
        </Panel>

        <Collapsible title={`What ${src?.fund ?? 'the fund'} did`} sub={src?.fund.startsWith('ARK') ? 'ARK’s daily trades' : 'Changes since the previous holdings'}>
          {f.moves.length === 0 ? (
            <Muted size={13}>No changes yet. Tracking started recently; moves show up from the next published holdings.</Muted>
          ) : (
            f.moves.slice(0, 12).map((m, i) => (
              <Row key={i} between>
                <MoveLine m={m} />
                <Muted size={12} num>{m.percent !== null ? `${m.percent.toFixed(2)}% of fund` : m.shares !== null ? `${Math.abs(m.shares).toLocaleString('en-US')} sh` : ''}</Muted>
              </Row>
            ))
          )}
        </Collapsible>

        <Collapsible title="Last rebalance" sub="Changes against the previous build">
          {f.rebalance.length === 0 ? (
            <Muted size={13}>No changes in the latest build.</Muted>
          ) : (
            f.rebalance.slice(0, 12).map((r) => (
              <Row key={`${r.ticker}-${r.kind}`} between>
                <Row gap={6}>
                  <T size={12} w={500} color={r.kind === 'in' || r.kind === 'up' ? c.goodText : c.badText}>{REBALANCE_LABEL[r.kind]}</T>
                  <T size={13} w={500}>{r.ticker}</T>
                </Row>
                <Muted size={12} num>{pctOf(r.from)} → {pctOf(r.to)}</Muted>
              </Row>
            ))
          )}
        </Collapsible>

        <Collapsible title="How this fund works">
          <T>{f.rule}</T>
          {f.notes.map((n) => <Muted key={n} size={13}>• {n}</Muted>)}
          {f.sources.map((s) => <TextLink key={s.fund} label={`${s.fund} · ${s.issuer} ↗`} href={s.page} />)}
          <Muted size={12}>Not financial advice. Tokenized stocks track the share price; they are not the shares themselves.</Muted>
        </Collapsible>
      </Page>
    </View>
  )
}

function Holding({ h, spark }: { h: FundHolding; spark?: number[] }) {
  const c = useColors()
  return (
    <Pressable
      disabled={!h.rwaId}
      onPress={() => router.push({ pathname: '/asset/[id]', params: { id: h.rwaId! } })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.hair, backgroundColor: pressed ? c.surface2 : 'transparent' })}
    >
      <AssetIcon src={h.icon} name={h.ticker} size={30} />
      <View style={{ flex: 1 }}>
        <T w={500} numberOfLines={1}>{h.name}</T>
        <Faint num>{h.ticker} · {pctOf(h.weight)}</Faint>
      </View>
      <Sparkline prices={spark} />
      <View style={{ minWidth: 76, alignItems: 'flex-end' }}>
        <T w={500} num>{usdPrice(h.price)}</T>
        <Change value={h.change24h} size={12} />
      </View>
    </Pressable>
  )
}
