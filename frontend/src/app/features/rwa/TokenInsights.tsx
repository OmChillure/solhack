import { ErrorNote } from '../../components/ui/ErrorNote'
import { useCoinNews, useCoinProfile } from '../../hooks/queries'
import { timeAgo } from '../../lib/format'
import type { TokenProfile } from '../../types'
import { chip, cx, linkish, muted, skelBlock, small } from '../../components/ui/styles'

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
const CHECK_ICON: Record<Level, string> = { ok: 'text-good-text', info: 'text-fg-2', warn: 'text-accent-text', bad: 'text-bad-text' }
const RISK = {
  low: 'text-good-text bg-[color-mix(in_srgb,var(--good)_16%,transparent)]',
  medium: 'text-accent-text bg-[rgba(61,123,240,0.14)]',
  high: 'text-bad-text bg-[color-mix(in_srgb,var(--bad)_16%,transparent)]',
} as const
const box = 'grid gap-3 content-start py-4 border-t border-hair first:border-t-0 first:pt-0'
const boxHead = 'flex items-center justify-between gap-3 [&_h3]:text-[15px] [&_h3]:font-semibold'

export function TokenInsights({ tokenId }: { tokenId: string }) {
  const profile = useCoinProfile(tokenId)
  const news = useCoinNews(tokenId)

  const checks = profile.data ? riskChecks(profile.data) : []
  const level = overall(checks)
  const categories = (profile.data?.categories ?? []).filter((c) => !/ecosystem$/i.test(c))

  return (
    <>
      <div className="grid grid-cols-2 gap-x-8 max-tablet:grid-cols-1 [&>section]:border-t-0 [&>section]:pt-0 max-tablet:[&>section+section]:border-t max-tablet:[&>section+section]:pt-4">
        <section className={box}>
          <div className={boxHead}>
            <h3>Risk</h3>
            {profile.data && <span className={cx('py-[2px] px-[9px] rounded-full text-[12px] font-medium', RISK[level])}>{LEVEL_LABEL[level]}</span>}
          </div>

          {profile.isError ? (
            <ErrorNote error={profile.error} what="Risk checks" onRetry={() => profile.refetch()} />
          ) : profile.isPending ? (
            <div className={skelBlock('sm')} />
          ) : (
            <ul className="grid gap-2 list-none text-[13px]">
              {checks.map((c) => (
                <li key={c.text} className={cx('flex items-baseline gap-2 leading-[1.45]', c.level === 'info' && 'text-fg-2')}>
                  <span
                    className={cx(
                      'flex-none w-4 h-4 inline-grid place-items-center rounded-[4px] text-[10px] font-bold [transform:translateY(2px)] bg-surface-3',
                      CHECK_ICON[c.level],
                    )}
                    aria-hidden="true"
                  >
                    {ICON[c.level]}
                  </span>
                  {c.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={box}>
          <div className={boxHead}>
            <h3>Categories</h3>
            {profile.data?.homepage && (
              <a className={linkish} href={profile.data.homepage} target="_blank" rel="noreferrer">
                Issuer website ↗
              </a>
            )}
          </div>

          {profile.isPending ? (
            <div className={skelBlock('sm')} />
          ) : categories.length ? (
            <div className="flex flex-wrap gap-1">
              {categories.map((c) => (
                <span key={c} className={chip()}>
                  {c}
                </span>
              ))}
            </div>
          ) : (
            <p className={cx(muted, small)}>No categories listed.</p>
          )}
        </section>
      </div>

      <section className={box}>
        <div className={boxHead}>
          <h3>News</h3>
        </div>

        {news.isError ? (
          <ErrorNote error={news.error} what="News" onRetry={() => news.refetch()} />
        ) : news.isPending ? (
          <div className={skelBlock('sm')} />
        ) : news.data.length ? (
          <ul className="grid list-none [&>li+li]:border-t [&>li+li]:border-hair">
            {news.data.slice(0, 8).map((n) => (
              <li key={n.url}>
                <a className="group flex items-center gap-3 py-[10px] no-underline" href={n.url} target="_blank" rel="noreferrer">
                  {n.image && <img className="flex-none w-[72px] h-12 object-cover rounded-[4px] bg-surface-3" src={n.image} alt="" loading="lazy" />}
                  <span>
                    <span className="block text-[14px] leading-[1.4] text-fg group-hover:text-accent-text">{n.title}</span>
                    <span className="block mt-[2px] text-[12px] text-fg-3">
                      {n.source_name ?? n.author ?? 'News'} · {timeAgo(n.posted_at)}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cx(muted, small)}>No recent news for this token.</p>
        )}
      </section>
    </>
  )
}
