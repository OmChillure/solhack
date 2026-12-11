import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { useFunds, type FundCard, type FundRules } from '../../features/funds/api'
import { pctOf } from '../../features/funds/format'
import { Announcements } from '../../features/home/Announcements'
import { AllocationBar, LogoStack } from '../../features/funds/parts'
import { timeAgo } from '../../lib/format'
import { Change, Collapsible, ErrorNote, Faint, Muted, Page, Panel, Row, Skeleton, T } from '../../ui/core'

const open = (slug: string) => router.push({ pathname: '/fund/[slug]', params: { slug } })

/** Tape funds: copies of real funds in Solana stock tokens, rebuilt every evening. */
export default function FundsScreen() {
  const funds = useFunds()
  const listed = funds.data?.funds.filter((f) => f.listed) ?? []
  const hidden = funds.data?.funds.filter((f) => !f.listed) ?? []
  return (
    <Page onRefresh={() => funds.refetch()} refreshing={funds.isRefetching}>
      <Announcements />
      <View style={{ gap: 4 }}>
        <T size={22} w={600}>Invest like the smart money</T>
        <Muted>Trade copies of real funds (S&P 500, ARK, BlackRock, sector ETFs) through tokenized stocks on Solana, weighted like the originals.</Muted>
      </View>

      {funds.data ? (
        listed.length ? (
          <View style={{ gap: 12 }}>
            {listed.map((f) => <FundTile key={f.slug} fund={f} />)}
          </View>
        ) : (
          <Building lastRun={funds.data.lastRun} />
        )
      ) : funds.isError ? (
        <ErrorNote error={funds.error} what="Funds" onRetry={() => funds.refetch()} />
      ) : (
        Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={180} />)
      )}

      {funds.data && funds.data.funds.length > 0 && <Rules rules={funds.data.rules} hidden={hidden} />}
    </Page>
  )
}

function FundTile({ fund: f }: { fund: FundCard }) {
  return (
    <Pressable onPress={() => open(f.slug)} accessibilityRole="button" accessibilityLabel={f.name} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Panel style={{ gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Row between gap={12}>
            <T size={17} w={600} style={{ flex: 1 }}>{f.name}</T>
            <LogoStack items={f.top} />
          </Row>
          <Muted size={13}>{f.tagline}</Muted>
        </View>
        <Row gap={8}>
          <Stat label="1 month" value={f.change30d} />
          <Stat label="3 months" value={f.change90d} />
          <Stat label="6 months" value={f.change180d} />
          <Stat label="1 year" value={f.change365d} />
        </Row>
        <AllocationBar items={f.top} total={f.holdingsCount} />
      </Panel>
    </Pressable>
  )
}

const Stat = ({ label, value }: { label: string; value: number | null }) => (
  <View style={{ flex: 1 }}>
    <Faint size={11}>{label}</Faint>
    <Change value={value} />
  </View>
)

/** Shown until the first daily run has built any fund. */
function Building({ lastRun }: { lastRun: { startedAt: string; finishedAt: string | null; ok: boolean | null } | null }) {
  const running = lastRun && !lastRun.finishedAt
  return (
    <Panel style={{ gap: 8, alignItems: 'center', paddingVertical: 40 }}>
      <T size={17} w={600}>{running ? 'Building today’s funds…' : 'No funds yet'}</T>
      <Muted style={{ textAlign: 'center' }}>{running ? `Started ${timeAgo(lastRun.startedAt)}; the first build takes about 20 minutes.` : lastRun?.ok === false ? 'The last build failed. It retries automatically within the hour.' : 'The first build starts shortly after the API starts.'}</Muted>
    </Panel>
  )
}

/** How funds get listed, and the ones that didn't make it today (with why). */
function Rules({ rules, hidden }: { rules: FundRules; hidden: FundCard[] }) {
  return (
    <Collapsible title="How funds get listed" sub={hidden.length ? `${hidden.length} not listed today` : undefined}>
      {[
        `A copy fund is listed only when at least ${pctOf(rules.minCoverage, 0)} of the real fund (by weight) trades on Solana. The rest of its weight is spread over those stocks in proportion.`,
        `Each stock is held through the cheapest of the Solana tokens from xStocks, Backpack Securities, Securitize and Ondo: a $1,000 buy can’t cost more than ${rules.maxCostPct}%.`,
        `At least ${pctOf(rules.minFill, 0)} of the basket’s target size, and never fewer than ${rules.minNames} stocks.`,
        `The issuer must have published holdings in the last ${rules.staleDays} days.`,
        `Not a near-copy of a fund already listed (more than ${pctOf(rules.maxOverlap, 0)} of the same stocks).`,
      ].map((r) => (
        <Muted key={r} size={13}>• {r}</Muted>
      ))}
      {hidden.map((f) => (
        <Pressable key={f.slug} onPress={() => open(f.slug)}>
          <T size={13} w={500}>{f.name}</T>
          <Muted size={12}>{f.reason}</Muted>
        </Pressable>
      ))}
    </Collapsible>
  )
}
