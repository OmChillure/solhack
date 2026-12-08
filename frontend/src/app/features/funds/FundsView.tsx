import { useMemo, type ReactNode } from 'react'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { cx, muted, panel, skelBlock } from '../../components/ui/styles'
import { timeAgo } from '../../lib/format'
import { useFunds, type FundCard, type FundRules } from './api'
import { ISSUER_LABEL, pctOf, shortDate } from './format'
import { AllocationBar, LogoStack } from './parts'

/** Tape funds: copies of real funds in Solana stock tokens, rebuilt every evening. */
export function FundsView({ onOpen }: { onOpen: (slug: string) => void }) {
  const funds = useFunds()
  const listed = useMemo(() => funds.data?.funds.filter((f) => f.listed) ?? [], [funds.data])
  const hidden = useMemo(() => funds.data?.funds.filter((f) => !f.listed) ?? [], [funds.data])

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5 min-w-0 animate-fade" aria-label="Funds">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1 max-w-[640px]">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">Invest like the smart money</h2>
          <p className={cx(muted, 'm-0 text-[14px]')}>
            Copies of real funds (the S&amp;P 500, ARK, BlackRock, sector ETFs) in tokenized stocks on Solana, weighted like the originals.
            Every stock in a fund can be bought. Rebuilt every evening after the funds publish their holdings.
          </p>
        </div>
      </header>

      {funds.isError ? (
        <ErrorNote error={funds.error} what="Funds" onRetry={() => funds.refetch()} />
      ) : funds.isPending ? (
        <div className="grid grid-cols-3 gap-4 max-narrow:grid-cols-2 max-phone:grid-cols-1">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={skelBlock('md')} />
          ))}
        </div>
      ) : listed.length === 0 ? (
        <Building lastRun={funds.data.lastRun} />
      ) : (
        <div className="grid grid-cols-3 gap-4 max-narrow:grid-cols-2 max-phone:grid-cols-1 [&>*]:min-w-0">
          {listed.map((f) => (
            <FundTile key={f.slug} fund={f} onOpen={onOpen} />
          ))}
        </div>
      )}

      {funds.data && (hidden.length > 0 || listed.length > 0) && <Rules rules={funds.data.rules} hidden={hidden} onOpen={onOpen} />}
    </section>
  )
}

function FundTile({ fund: f, onOpen }: { fund: FundCard; onOpen: (slug: string) => void }) {
  return (
    <a
      href={`?view=funds&open=fund:${f.slug}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        onOpen(f.slug)
      }}
      className="group relative grid content-start gap-4 p-5 rounded-[16px] border border-hair bg-surface text-fg no-underline transition-[border-color,background] duration-200 hover:border-hair-strong hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 max-tablet:p-4"
    >
      <div className="grid gap-1">
        <div className="flex items-center justify-between gap-3">
          <h3 className="min-w-0 text-[17px] font-semibold tracking-[-0.01em]">{f.name}</h3>
          <LogoStack items={f.top} max={4} />
        </div>
        <p className={cx(muted, 'm-0 text-[13px] leading-snug')}>{f.tagline}</p>
      </div>

      <dl className="m-0 grid grid-cols-4 gap-3">
        <Stat label="1 month" value={<Change value={f.change30d} />} />
        <Stat label="3 months" value={<Change value={f.change90d} />} />
        <Stat label="6 months" value={<Change value={f.change180d} />} />
        <Stat label="1 year" value={<Change value={f.change365d} />} />
      </dl>

      <AllocationBar items={f.top} total={f.holdingsCount} show={5} />

      <p className="m-0 text-[12px] text-fg-3">
        <span className="text-fg-2">
          {f.holdingsCount} stocks ·{' '}
          <span title={f.sources[0]?.name}>copies {f.sources[0]?.fund}</span>
          {f.copied !== null && <> (holds {pctOf(f.copied, 0)})</>}
        </span>
        <br />
        Via {f.issuers.map((i) => ISSUER_LABEL[i]).join(', ')}
      </p>

      <span
        className="group/refresh absolute right-4 bottom-4 grid place-items-center w-7 h-7 rounded-full text-fg-3 cursor-default outline-none hover:text-fg hover:bg-hair focus-visible:text-fg focus-visible:bg-hair max-tablet:right-3 max-tablet:bottom-3"
        tabIndex={0}
        aria-label={`Last refreshed ${shortDate(f.asOf)}`}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" />
          <path d="M12 8h.01" />
        </svg>
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-[8px] bg-fg px-[10px] py-[6px] text-[12px] font-medium text-on-text opacity-0 translate-y-1 transition-[opacity,transform] duration-150 group-hover/refresh:opacity-100 group-hover/refresh:translate-y-0 group-focus-visible/refresh:opacity-100 group-focus-visible/refresh:translate-y-0"
        >
          Last refreshed {shortDate(f.asOf)}
        </span>
      </span>
    </a>
  )
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="grid gap-[2px] min-w-0" title={hint}>
      <dt className="text-[11px] text-fg-3">{label}</dt>
      <dd className="m-0 text-[14px] font-medium tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">{value}</dd>
    </div>
  )
}

/** Shown until the first daily run has built any fund. */
function Building({ lastRun }: { lastRun: { startedAt: string; finishedAt: string | null; ok: boolean | null } | null }) {
  const running = lastRun && !lastRun.finishedAt
  return (
    <div className={cx(panel, 'grid justify-items-center gap-2 py-14 text-center')}>
      <h3 className="text-[17px] font-semibold">{running ? 'Building today’s funds…' : 'No funds yet'}</h3>
      <p className={cx(muted, 'm-0 max-w-[460px]')}>
        {running
          ? `Downloading holdings, listing the Solana stock tokens on CoinGecko and checking each one with a Jupiter quote. Started ${timeAgo(lastRun.startedAt)}; the first build takes about 20 minutes.`
          : lastRun?.ok === false
            ? 'The last build failed. It retries automatically within the hour.'
            : 'The first build starts shortly after the API starts.'}
      </p>
    </div>
  )
}

/** How funds get listed, and the ones that didn't make it today (with why). */
function Rules({ rules, hidden, onOpen }: { rules: FundRules; hidden: FundCard[]; onOpen: (slug: string) => void }) {
  return (
    <details className={cx(panel, 'group/rules')}>
      <summary className="flex items-center justify-between gap-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="font-medium">How funds get listed{hidden.length > 0 && <span className={muted}> · {hidden.length} not listed today</span>}</span>
        <span className="text-fg-3 transition-transform group-open/rules:rotate-180" aria-hidden="true">
          ▾
        </span>
      </summary>
      <div className="grid gap-4 mt-4">
        <ul className="m-0 pl-5 grid gap-1 text-[13px] text-fg-2">
          <li>A copy fund is listed only when at least {pctOf(rules.minCoverage, 0)} of the real fund (by weight) trades on Solana. The rest of its weight is spread over those stocks in proportion, so returns stay close to the original.</li>
          <li>Each stock is held through the cheapest of the Solana tokens from xStocks, Backpack Securities, Securitize and Ondo, and must be buyable through Jupiter: a $1,000 buy can’t cost more than {rules.maxCostPct}%.</li>
          <li>At least {pctOf(rules.minFill, 0)} of the basket’s target size, and never fewer than {rules.minNames} stocks.</li>
          <li>The issuer must have published holdings in the last {rules.staleDays} days.</li>
          <li>Not a near-copy of a fund already listed (more than {pctOf(rules.maxOverlap, 0)} of the same stocks).</li>
        </ul>
        {hidden.length > 0 && (
          <ul className="m-0 p-0 list-none grid gap-2">
            {hidden.map((f) => (
              <li key={f.slug} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 border-t border-hair text-[13px]">
                <button type="button" className="p-0 border-0 bg-transparent text-fg font-medium cursor-pointer hover:underline" onClick={() => onOpen(f.slug)}>
                  {f.name}
                </button>
                <span className={muted}>{f.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}
