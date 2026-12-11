import { View } from 'react-native'
import { useCoinNews, useCoinProfile } from '../../hooks/queries'
import { num, timeAgo } from '../../lib/format'
import { ErrorNote, Faint, Line, Muted, Row, Skeleton, T, TextLink, Chip } from '../../ui/core'

/** A token's on-chain checks, categories and latest news. */
export function TokenInsights({ tokenId }: { tokenId: string }) {
  const profile = useCoinProfile(tokenId)
  const news = useCoinNews(tokenId)
  const p = profile.data
  return (
    <View style={{ gap: 14 }}>
      {profile.isError ? (
        <ErrorNote error={profile.error} what="Token details" onRetry={() => profile.refetch()} />
      ) : !p ? (
        <Skeleton />
      ) : (
        <>
          {p.notices.map((n) => <Muted key={n} size={13}>{n}</Muted>)}
          {p.onchain && (
            <View style={{ gap: 8 }}>
              <Line label="Holders" value={num(p.onchain.holders)} />
              <Line label="Held by top 10" value={p.onchain.top10Pct === null ? '—' : `${p.onchain.top10Pct.toFixed(1)}%`} />
              <Line label="Trust score" value={p.onchain.gtScore === null ? '—' : `${Math.round(p.onchain.gtScore)} / 100`} />
              <Line label="Verified" value={p.onchain.verified ? 'Yes' : 'No'} />
              <Line label="Can mint more" value={p.onchain.mintAuthority ? 'Yes, the issuer' : 'No'} />
              <Line label="Can freeze" value={p.onchain.freezeAuthority ? 'Yes, the issuer' : 'No'} />
            </View>
          )}
          {p.categories.length > 0 && (
            <Row wrap gap={6}>
              {p.categories.slice(0, 6).map((x) => <Chip key={x} label={x} />)}
            </Row>
          )}
          {p.homepage && <TextLink label="Website ↗" href={p.homepage} />}
        </>
      )}
      {news.data && news.data.length > 0 && (
        <View style={{ gap: 10 }}>
          <T w={600}>News</T>
          {news.data.slice(0, 5).map((n) => (
            <View key={n.url}>
              <TextLink label={n.title} href={n.url} />
              <Faint>{[n.source_name, timeAgo(n.posted_at)].filter(Boolean).join(' · ')}</Faint>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
