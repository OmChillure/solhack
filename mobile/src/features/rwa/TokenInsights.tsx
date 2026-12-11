import { View } from 'react-native'
import { useCoinNews, useCoinProfile } from '../../hooks/queries'
import { timeAgo } from '../../lib/format'
import type { TokenProfile } from '../../types'
import { Chip, ErrorNote, Faint, Muted, Row, Skeleton, T, TextLink } from '../../ui/core'
import { useColors } from '../../ui/theme'

type Level = 'ok' | 'info' | 'warn' | 'bad'
interface Check {
  level: Level
  text: string
}

const yes = (v: string | boolean | null) => v === true || v === 'yes'

/** Plain-language checks from CoinGecko notices and GeckoTerminal's on-chain data. */
function riskChecks(p: TokenProfile): Check[] {
  const out: Check[] = p.notices.map((text) => ({ level: 'bad', text }))
  const o = p.onchain
  if (!o) return [...out, { level: 'warn', text: 'No onchain data to check this token.' }]
  if (yes(o.honeypot)) out.push({ level: 'bad', text: 'Flagged as a possible honeypot: you may not be able to sell.' })
  if (o.gtScore != null) {
    const score = Math.round(o.gtScore)
    out.push({ level: score >= 70 ? 'ok' : score >= 40 ? 'warn' : 'bad', text: `Trust score ${score}/100 on GeckoTerminal.` })
  }
  if (o.holders != null) out.push({ level: o.holders >= 1000 ? 'ok' : o.holders >= 100 ? 'warn' : 'bad', text: `${o.holders.toLocaleString('en-US')} holders.` })
  if (o.top10Pct != null) {
    const pct = Math.round(o.top10Pct)
    out.push({ level: pct > 90 ? 'bad' : pct > 75 ? 'warn' : 'ok', text: `Top 10 wallets hold ${pct}% of supply.` })
  }
  if (o.verified) out.push({ level: 'ok', text: 'Token info verified on GeckoTerminal.' })
  if (yes(o.mintAuthority)) out.push({ level: 'info', text: 'Issuer can mint new tokens (normal for assets backed 1:1).' })
  if (yes(o.freezeAuthority)) out.push({ level: 'info', text: 'Issuer can freeze wallets (used for compliance).' })
  return out
}

const ICON: Record<Level, string> = { ok: '✓', info: 'i', warn: '!', bad: '✕' }

/** A token's risk rating and the checks behind it, its categories, and the latest news. */
export function TokenInsights({ tokenId }: { tokenId: string }) {
  const c = useColors()
  const profile = useCoinProfile(tokenId)
  const news = useCoinNews(tokenId)
  const p = profile.data
  const checks = p ? riskChecks(p) : []
  const color: Record<Level, string> = { ok: c.goodText, info: c.text2, warn: c.accentText, bad: c.badText }
  const [rating, tone] = checks.some((x) => x.level === 'bad') ? ['High risk', c.badText] : checks.some((x) => x.level === 'warn') ? ['Medium risk', c.accentText] : ['Low risk', c.goodText]
  const categories = (p?.categories ?? []).filter((x) => !/ecosystem$/i.test(x))

  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8 }}>
        <Row between>
          <T size={15} w={600}>Risk</T>
          {p && (
            <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, backgroundColor: c.surface3 }}>
              <T size={12} w={500} color={tone}>{rating}</T>
            </View>
          )}
        </Row>
        {profile.isError ? (
          <ErrorNote error={profile.error} what="Risk checks" onRetry={() => profile.refetch()} />
        ) : !p ? (
          <Skeleton />
        ) : (
          checks.map((x) => (
            <Row key={x.text} style={{ alignItems: 'flex-start' }}>
              <T size={13} w={600} color={color[x.level]} style={{ width: 16, textAlign: 'center' }}>{ICON[x.level]}</T>
              <T size={13} color={x.level === 'info' ? c.text2 : c.text} style={{ flex: 1 }}>{x.text}</T>
            </Row>
          ))
        )}
      </View>

      {p && (
        <View style={{ gap: 8 }}>
          <Row between>
            <T size={15} w={600}>Categories</T>
            {p.homepage && <TextLink label="Issuer website ↗" href={p.homepage} />}
          </Row>
          {categories.length ? (
            <Row wrap gap={6}>
              {categories.map((x) => <Chip key={x} label={x} />)}
            </Row>
          ) : (
            <Muted size={13}>No categories listed.</Muted>
          )}
        </View>
      )}

      <View style={{ gap: 10 }}>
        <T size={15} w={600}>News</T>
        {news.isError ? (
          <ErrorNote error={news.error} what="News" onRetry={() => news.refetch()} />
        ) : news.isPending ? (
          <Skeleton />
        ) : news.data?.length ? (
          news.data.slice(0, 5).map((n) => (
            <View key={n.url}>
              <TextLink label={n.title} href={n.url} />
              <Faint>{[n.source_name, timeAgo(n.posted_at)].filter(Boolean).join(' · ')}</Faint>
            </View>
          ))
        ) : (
          <Muted size={13}>No recent news for this token.</Muted>
        )}
      </View>
    </View>
  )
}
