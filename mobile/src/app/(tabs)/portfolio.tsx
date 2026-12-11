import AsyncStorage from '@react-native-async-storage/async-storage'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useFunds } from '../../features/funds/api'
import { ISSUER_LABEL } from '../../features/funds/format'
import { LogoStack } from '../../features/funds/parts'
import { usePortfolio, usePortfolioChart, type ChartScope } from '../../features/portfolio/api'
import { WithdrawSheet } from '../../features/portfolio/WithdrawSheet'
import { useAuth } from '../../hooks/useAuth'
import { shortAddr, timeAgo, usdCompact } from '../../lib/format'
import { AreaChart } from '../../ui/charts'
import { AssetIcon, Badge, Change, CopyButton, ErrorNote, Faint, font, Icon, Muted, Page, Panel, PanelHead, Row, Segmented, Sheet, SignInPanel, Skeleton, T, Tabs, TapeAvatar, type IconName } from '../../ui/core'
import { useColors } from '../../ui/theme'

const PERIODS = [
  { key: '1', label: '1D', words: 'today' },
  { key: '7', label: '1W', words: 'this week' },
  { key: '30', label: '1M', words: 'this month' },
  { key: '90', label: '3M', words: 'past 3 months' },
  { key: '365', label: '1Y', words: 'past year' },
  { key: 'max', label: 'All', words: 'all time' },
] as const
type Period = (typeof PERIODS)[number]['key']

const SCOPES: { value: ChartScope; label: string; title: string }[] = [
  { value: 'all', label: 'Overall', title: 'Net worth' },
  { value: 'stocks', label: 'Stocks', title: 'Stocks' },
  { value: 'funds', label: 'Funds', title: 'Funds' },
]

const usd = (v: number) => (Math.abs(v) >= 1e6 ? usdCompact(v) : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }))

export default function PortfolioScreen() {
  const { ready, authenticated } = useAuth()
  if (!ready) return <Page><Skeleton height={280} /></Page>
  if (!authenticated)
    return (
      <Page>
        <SignInPanel title="Your portfolio" body="Sign in to see your Tape wallet: what it holds, what it’s worth, and how it has done." />
      </Page>
    )
  return <Portfolio />
}

interface Line {
  id: string
  fund: boolean
  cash: boolean
  name: string
  symbol: string
  icon: string | null
  slug?: string
  coinId?: string | null
  issuer?: string | null
  value: number
  change: number | null
}

function Portfolio() {
  const c = useColors()
  const portfolio = usePortfolio()
  const funds = useFunds()
  const [period, setPeriod] = useState<Period>('30')
  const [scope, setScope] = useState<ChartScope>('all')
  const [tab, setTab] = useState<'assets' | 'funds'>('assets')
  const [sheet, setSheet] = useState<'receive' | 'withdraw' | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  const p = portfolio.data
  const chart = usePortfolioChart(period, scope, !!p && p.totalValue > 0)

  // Stocks, funds and cash. Other crypto (SOL for fees and the like) is listed on the Profile tab.
  const lines = useMemo<Line[]>(
    () => [
      ...(p?.funds ?? []).map((f) => ({ id: `fund:${f.slug}`, fund: true, cash: false, name: f.name, symbol: 'Tape fund', icon: null, slug: f.slug, value: f.value, change: f.change24h })),
      ...(p?.holdings ?? []).filter((h) => h.kind !== 'crypto').map((h) => ({ id: h.mint, fund: false, cash: h.kind === 'cash', name: h.name, symbol: h.symbol, icon: h.icon, coinId: h.coinId, issuer: h.issuer, value: h.value, change: h.change24h })),
    ],
    [p],
  )

  if (!p) return <Page>{portfolio.isError ? <ErrorNote error={portfolio.error} what="Your portfolio" onRetry={() => portfolio.refetch()} /> : <><Skeleton height={56} /><Skeleton height={320} /></>}</Page>

  const total = lines.reduce((s, l) => s + l.value, 0)
  const shown = lines.filter((l) => (scope === 'all' ? true : scope === 'funds' ? l.fund : !l.fund && !l.cash)).reduce((s, l) => s + l.value, 0)
  const series = shown > 0 ? (chart.data?.series ?? []) : []
  const first = series[0]?.[1]
  const change = first && series.length > 1 ? { usd: shown - first, pct: (shown / first - 1) * 100 } : null
  const up = !change || change.usd >= -0.005
  const point = scrub !== null ? series[scrub] : undefined
  const rows = lines.filter((l) => (tab === 'funds') === l.fund).sort((a, b) => b.value - a.value)

  return (
    <Page onRefresh={() => portfolio.refetch()} refreshing={portfolio.isRefetching}>
      <Row gap={12}>
        <TapeAvatar address={p.wallet} size={44} />
        <View style={{ flex: 1 }}>
          <Row gap={2}>
            <WalletName id={p.wallet} />
            <CopyButton text={p.wallet} label="Copy address" />
          </Row>
          <Faint>{shortAddr(p.wallet)} · Solana{p.updatedAt ? ` · prices updated ${timeAgo(p.updatedAt)}` : ''}</Faint>
        </View>
      </Row>

      <Panel flush>
        <View style={{ padding: 16, gap: 10 }}>
          <Muted size={15} w={500}>{SCOPES.find((s) => s.value === scope)!.title}</Muted>
          <T size={38} w={600} num numberOfLines={1} adjustsFontSizeToFit>{usd(point ? point[1] : shown)}</T>
          {point ? (
            <Faint size={14} num>{new Date(point[0]).toLocaleString('en-US', period === '1' ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', year: 'numeric' })}</Faint>
          ) : change ? (
            <T w={500} num color={up ? c.goodText : c.badText}>
              {up ? '▲' : '▼'} {usd(Math.abs(change.usd))} ({Math.abs(change.pct).toFixed(2)}%) <Faint size={14}>{PERIODS.find((x) => x.key === period)!.words}</Faint>
            </T>
          ) : (
            <Faint size={14}>{total <= 0 ? 'Nothing here yet. Tap Receive to add USDC.' : shown <= 0 ? (scope === 'funds' ? 'No funds yet.' : 'No stocks yet.') : ' '}</Faint>
          )}
          {total > 0 && <Segmented value={scope} options={SCOPES} onChange={(v) => (setScope(v), setScrub(null))} label="Show performance of" />}
        </View>
        {shown > 0 && (
          <>
            <AreaChart series={series} up={up} onScrub={setScrub} />
            <View style={{ padding: 16, paddingTop: 8 }}>
              <Tabs value={period} options={PERIODS} onChange={(v) => (setPeriod(v), setScrub(null))} />
            </View>
          </>
        )}
      </Panel>

      <Row gap={10}>
        <Action icon="receive" label="Receive" onPress={() => setSheet('receive')} />
        <Action icon="withdraw" label="Withdraw" onPress={() => setSheet('withdraw')} disabled={!lines.some((l) => l.symbol === 'USDC' && l.value > 0)} />
      </Row>

      {total > 0 && (
        <Panel flush>
          <PanelHead title="Holdings" count={rows.length} right={<Segmented value={tab} options={[{ value: 'assets', label: 'Assets' }, { value: 'funds', label: 'Funds' }]} onChange={setTab} label="Show" />} />
          {rows.map((l) => {
            const top = l.slug ? funds.data?.funds.find((f) => f.slug === l.slug)?.top : undefined
            const open = l.slug ? () => router.push({ pathname: '/fund/[slug]', params: { slug: l.slug! } }) : l.coinId ? () => router.push({ pathname: '/token/[id]', params: { id: l.coinId! } }) : undefined
            return (
              <Pressable key={l.id} onPress={open} disabled={!open} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.hair, backgroundColor: pressed ? c.surface2 : 'transparent' })}>
                {top ? <LogoStack items={top} max={3} size={20} /> : <AssetIcon src={l.icon} name={l.name} size={34} />}
                <View style={{ flex: 1 }}>
                  <T w={500} numberOfLines={1}>{l.name}</T>
                  <Row gap={6}>
                    <Faint>{l.symbol}</Faint>
                    {l.issuer && <Badge label={(ISSUER_LABEL as Record<string, string>)[l.issuer] ?? l.issuer} />}
                  </Row>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T w={600} num>{usd(l.value)}</T>
                  <Row gap={6}>
                    <Faint num>{((l.value / total) * 100).toFixed(1)}%</Faint>
                    {!l.cash && <Change value={l.change} size={12} />}
                  </Row>
                </View>
              </Pressable>
            )
          })}
          {!rows.length && <Muted style={{ textAlign: 'center', padding: 28 }}>{tab === 'funds' ? 'No funds yet. Buy one from the Funds tab.' : 'No stocks yet.'}</Muted>}
        </Panel>
      )}

      {sheet === 'receive' && (
        <Sheet title="Receive" onClose={() => setSheet(null)}>
          <Muted>Your Tape wallet address on Solana. Tokens sent from other networks won’t arrive.</Muted>
          <Row style={{ padding: 16, borderRadius: 12, backgroundColor: c.surface2 }}>
            <T w={500} selectable style={{ flex: 1 }}>{p.wallet}</T>
            <CopyButton text={p.wallet} label="Copy address" />
          </Row>
        </Sheet>
      )}
      {sheet === 'withdraw' && <WithdrawSheet onClose={() => setSheet(null)} />}
    </Page>
  )
}

const nameKey = (id: string) => `tape:vault-name:${id}`

/** The wallet's name: tap to rename it. Kept on this phone. */
function WalletName({ id }: { id: string }) {
  const c = useColors()
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<string | null>(null)
  useEffect(() => {
    AsyncStorage.getItem(nameKey(id)).then((v) => setName(v ?? '')).catch(() => {})
  }, [id])

  const save = () => {
    if (draft === null) return
    const v = draft.trim()
    setName(v)
    setDraft(null)
    void (v ? AsyncStorage.setItem(nameKey(id), v) : AsyncStorage.removeItem(nameKey(id))).catch(() => {})
  }

  if (draft !== null)
    return <TextInput autoFocus selectTextOnFocus value={draft} maxLength={32} onChangeText={setDraft} onBlur={save} onSubmitEditing={save} placeholder={shortAddr(id)} placeholderTextColor={c.text3} accessibilityLabel="Wallet name" style={{ flex: 1, height: 34, padding: 0, fontFamily: font(600), fontSize: 16, color: c.text }} />
  return (
    <Pressable onPress={() => setDraft(name)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Wallet name: ${name || shortAddr(id)}. Tap to rename`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      <T size={16} w={600} numberOfLines={1} style={{ flexShrink: 1 }}>{name || shortAddr(id)}</T>
      <Icon name="pencil" size={13} color={c.text3} />
    </Pressable>
  )
}

function Action({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const c = useColors()
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, height: 72, padding: 12, borderRadius: 14, justifyContent: 'space-between', backgroundColor: pressed ? c.surface3 : c.surface2, opacity: disabled ? 0.45 : 1 })}>
      <Icon name={icon} size={18} />
      <T w={500}>{label}</T>
    </Pressable>
  )
}
