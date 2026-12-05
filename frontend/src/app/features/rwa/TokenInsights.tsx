import { ErrorNote } from '../../components/ui/ErrorNote'
import { useCoinNews, useCoinProfile } from '../../hooks/queries'
import { timeAgo } from '../../lib/format'
import type { TokenProfile } from '../../types'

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

  if (!o) return [...out, { level: 'warn', text: 'No on-chain data to check this token.' }]

  if (yes(o.honeypot)) out.push({ level: 'bad', text: 'Flagged as a possible honeypot: you may not be able to sell.' })

  if (o.gtScore != null) {
    const score = Math.round(o.gtScore)
    out.push({ level: score >= 70 ? 'ok' : score >= 40 ? 'warn' : 'bad', text: `Trust score ${score}/100 on GeckoTerminal.` })
  }

  if (o.holders != null) {
    out.push({ level: o.holders >= 1000 ? 'ok' : o.holders >= 100 ? 'warn' : 'bad', text: `${o.holders.toLocaleString('en-US')} holders.` })
  }

  if (o.top10Pct != null) {
    const pct = Math.round(o.top10Pct)
    out.push({ level: pct > 90 ? 'bad' : pct > 75 ? 'warn' : 'ok', text: `Top 10 wallets hold ${pct}% of supply.` })
  }

  if (o.verified) out.push({ level: 'ok', text: 'Token info verified on GeckoTerminal.' })
  if (yes(o.mintAuthority)) out.push({ level: 'info', text: 'Issuer can mint new tokens (normal for assets backed 1:1).' })
  if (yes(o.freezeAuthority)) out.push({ level: 'info', text: 'Issuer can freeze wallets (used for compliance).' })

  return out
}

const LEVEL_LABEL = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' } as const

function overall(checks: Check[]): keyof typeof LEVEL_LABEL {
  if (checks.some((c) => c.level === 'bad')) return 'high'
  if (checks.some((c) => c.level === 'warn')) return 'medium'

  return 'low'
}

const ICON: Record<Level, string> = { ok: '✓', info: 'i', warn: '!', bad: '✕' }

export function TokenInsights({ tokenId }: { tokenId: string }) {
  const profile = useCoinProfile(tokenId)
  const news = useCoinNews(tokenId)

  const checks = profile.data ? riskChecks(profile.data) : []
  const level = overall(checks)
  const categories = (profile.data?.categories ?? []).filter((c) => !/ecosystem$/i.test(c))

  return (
    <>
      <div className="insights">
        <section className="box">
          <div className="box__head">
            <h3>Risk</h3>
            {profile.data && <span className={`risk risk--${level}`}>{LEVEL_LABEL[level]}</span>}
          </div>

          {profile.isError ? (
            <ErrorNote error={profile.error} what="Risk checks" onRetry={() => profile.refetch()} />
          ) : profile.isPending ? (
            <div className="skel-block skel-block--sm" />
          ) : (
            <ul className="checks">
              {checks.map((c) => (
                <li key={c.text} className={`check check--${c.level}`}>
                  <span className="check__icon" aria-hidden="true">
                    {ICON[c.level]}
                  </span>
                  {c.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="box">
          <div className="box__head">
            <h3>Categories</h3>
            {profile.data?.homepage && (
              <a className="linkish" href={profile.data.homepage} target="_blank" rel="noreferrer">
                Issuer website ↗
              </a>
            )}
          </div>

          {profile.isPending ? (
            <div className="skel-block skel-block--sm" />
          ) : categories.length ? (
            <div className="chips">
              {categories.map((c) => (
                <span key={c} className="chip">
                  {c}
                </span>
              ))}
            </div>
          ) : (
            <p className="muted small">No categories listed.</p>
          )}
        </section>
      </div>

      <section className="box">
        <div className="box__head">
          <h3>News</h3>
        </div>

        {news.isError ? (
          <ErrorNote error={news.error} what="News" onRetry={() => news.refetch()} />
        ) : news.isPending ? (
          <div className="skel-block skel-block--sm" />
        ) : news.data.length ? (
          <ul className="news">
            {news.data.slice(0, 8).map((n) => (
              <li key={n.url}>
                <a className="news__item" href={n.url} target="_blank" rel="noreferrer">
                  {n.image && <img className="news__img" src={n.image} alt="" loading="lazy" />}
                  <span>
                    <span className="news__title">{n.title}</span>
                    <span className="news__meta">
                      {n.source_name ?? n.author ?? 'News'} · {timeAgo(n.posted_at)}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">No recent news for this token.</p>
        )}
      </section>
    </>
  )
}
