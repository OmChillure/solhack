import { useMemo, useState, type ReactNode } from 'react'
import { Segmented } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { badge, cx, muted, panel, skelBlock } from '../../components/ui/styles'
import { timeAgo } from '../../lib/format'
import { useFunds, type FundCard, type FundRules } from './api'
import { fundType, ISSUER_LABEL, pctOf, shortDate, TYPE_LABEL, type FundType } from './format'
import { AllocationBar, LogoStack, MoveLine } from './parts'

type Sort = 'featured' | 'change30d' | 'change90d' | 'change180d' | 'change365d' | 'cost'

/** Tape funds: copies of real funds (and two smart-money baskets) in Solana stock tokens, rebuilt every evening. */
export function FundsView({ onOpen }: { onOpen: (slug: string) => void }) {
  const funds = useFunds()
  const [sort, setSort] = useState<Sort>('featured')
  const [type, setType] = useState<FundType>('copy')

  // Curated baskets are coming soon: only copy funds show for now.
  const copies = useMemo(() => funds.data?.funds.filter((f) => fundType(f.kind) === 'copy') ?? [], [funds.data])
  const listed = useMemo(() => copies.filter((f) => f.listed), [copies])
  const hidden = useMemo(() => copies.filter((f) => !f.listed), [copies])
  const shown = useMemo(() => {
    if (sort === 'featured') return listed
    if (sort === 'cost') return [...listed].sort((a, b) => (a.cost1k ?? Infinity) - (b.cost1k ?? Infinity))
    return [...listed].sort((a, b) => (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity))
  }, [listed, sort])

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
        {listed.length > 0 && (
          <div className="flex flex-wrap gap-2 min-w-0 max-w-full [&_button]:whitespace-nowrap">
            <SlideToggle<FundType>
              label="Fund type"
              value={type}
              onChange={setType}
              options={[
                { value: 'copy', label: 'Funds', tag: listed.length },
                { value: 'curated', label: 'Curated by Tape', tag: 'Soon' },
              ]}
            />
            {type === 'copy' && (
            <Segmented<Sort>
              label="Sort funds"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'featured', label: 'Featured' },
                { value: 'change30d', label: '1M' },
                { value: 'change90d', label: '3M' },
                { value: 'change180d', label: '6M' },
                { value: 'change365d', label: '1Y' },
                { value: 'cost', label: 'Cheapest to buy' },
              ]}
            />
            )}
          </div>
        )}
      </header>

      {funds.isError ? (
        <ErrorNote error={funds.error} what="Funds" onRetry={() => funds.refetch()} />
      ) : funds.isPending ? (
        <div className="grid grid-cols-3 gap-4 max-narrow:grid-cols-2 max-phone:grid-cols-1">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={skelBlock('md')} />
          ))}
        </div>
      ) : type === 'curated' ? (
        <CuratedSoon />
      ) : listed.length === 0 ? (
        <Building lastRun={funds.data.lastRun} />
      ) : (
        <div className="grid grid-cols-3 gap-4 max-narrow:grid-cols-2 max-phone:grid-cols-1 [&>*]:min-w-0">
          {shown.map((f) => (
            <FundTile key={f.slug} fund={f} onOpen={onOpen} />
          ))}
        </div>
      )}

      {funds.data && (hidden.length > 0 || listed.length > 0) && <Rules rules={funds.data.rules} hidden={hidden} onOpen={onOpen} />}
    </section>
  )
}

function FundTile({ fund: f, onOpen }: { fund: FundCard; onOpen: (slug: string) => void }) {
  const move = f.latestMoves[0]
  return (
    <a
      href={`?view=funds&open=fund:${f.slug}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        onOpen(f.slug)
      }}
      className="group grid content-start gap-4 p-5 rounded-[16px] border border-hair bg-surface text-fg no-underline transition-[border-color,background] duration-200 hover:border-hair-strong hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 max-tablet:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <span className={badge()}>{TYPE_LABEL[fundType(f.kind)]}</span>
        <span className="text-[12px] text-fg-3">
          {f.kind === 'buys' ? 'Trades' : 'Holdings'} {shortDate(f.asOf)}
        </span>
      </div>

      <div className="grid gap-1">
        <h3 className="text-[17px] font-semibold tracking-[-0.01em]">{f.name}</h3>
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
          <span title={f.sources.map((s) => s.name).join(', ')}>
            {f.kind === 'copy' ? `copies ${f.sources[0]?.fund}` : f.kind === 'buys' ? 'last week’s buys' : `from ${f.books.join(', ')}`}
          </span>
          {f.kind === 'copy' && f.copied !== null && <> (holds {pctOf(f.copied, 0)})</>}
        </span>
        <br />
        Via {f.issuers.map((i) => ISSUER_LABEL[i]).join(', ')}
      </p>

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-hair text-[13px] min-h-[34px]">
        {move ? <MoveLine m={move} /> : <span className="text-fg-3">No moves since tracking started</span>}
        <LogoStack items={f.top} max={4} />
      </div>
    </a>
  )
}

/** Two-way switch with a thumb that slides to the chosen side. */
function SlideToggle<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: [{ value: T; label: string; tag: string | number }, { value: T; label: string; tag: string | number }]
  onChange: (v: T) => void
  label: string
}) {
  const at = options.findIndex((o) => o.value === value)
  return (
    <div role="radiogroup" aria-label={label} className="relative grid grid-cols-2 p-[3px] rounded-full border border-hair bg-surface max-phone:w-full">
      <span
        aria-hidden="true"
        className="absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-fg transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"
        style={{ transform: `translateX(${at * 100}%)` }}
      />
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                onChange(options[e.key === 'ArrowLeft' ? 0 : 1].value)
              }
            }}
            className={cx(
              'relative z-[1] h-8 px-4 rounded-full border-0 bg-transparent cursor-pointer text-[13px] font-medium whitespace-nowrap transition-colors duration-300',
              on ? 'text-surface' : 'text-fg-2 hover:text-fg',
            )}
          >
            {o.label}{' '}
            {typeof o.tag === 'number' ? (
              <span className={cx('tabular-nums', on ? 'opacity-70' : 'text-fg-3')}>{o.tag}</span>
            ) : (
              <span className="ml-1 py-px px-[7px] rounded-full bg-[rgba(201,162,39,0.16)] text-accent-text text-[11px] font-medium">{o.tag}</span>
            )}
          </button>
        )
      })}
    </div>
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

/** The curated side of the switch, until Tape's own baskets launch. */
function CuratedSoon() {
  return (
    <div className={cx(panel, 'grid justify-items-center gap-2 py-14 text-center')}>
      <span className="py-px px-[9px] rounded-full bg-[rgba(201,162,39,0.14)] text-accent-text text-[12px] font-medium">Coming soon</span>
      <h3 className="text-[17px] font-semibold">Curated by Tape</h3>
      <p className={cx(muted, 'm-0 max-w-[460px]')}>
        Baskets Tape builds itself from what the smart money holds and buys. Until then, the funds above copy real US funds, weighted like the originals.
      </p>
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
