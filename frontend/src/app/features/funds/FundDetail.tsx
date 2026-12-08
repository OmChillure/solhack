import { useState } from 'react'
import { AssetIcon, StatTile } from '../../components/ui/bits'
import { BackButton } from '../../components/ui/BackButton'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import {
  assetName,
  assetSub,
  badge,
  btn,
  cx,
  detail as detailPage,
  detailHead,
  detailSection,
  muted,
  note,
  num,
  panel,
  panelFlush,
  sectionHead,
  skelBlock,
  small,
  tbl,
  tblWrap,
  thNum,
  tiles,
} from '../../components/ui/styles'
import { timeAgo, usdCompact, usdPrice } from '../../lib/format'
import { useFund } from './api'
import { fundType, ISSUER_LABEL, pctOf, shortDate, TYPE_LABEL } from './format'
import { AllocationBar, MoveLine } from './parts'

const REBALANCE_LABEL = { in: 'Added', out: 'Removed', up: 'Raised', down: 'Cut' } as const

export function FundDetail({ slug, onBack, onOpenStock }: { slug: string; onBack: () => void; onOpenStock: (rwaId: string) => void }) {
  const fund = useFund(slug)
  // The holding hovered in the table or the allocation bar; both highlight it.
  const [active, setActive] = useState<string | null>(null)

  if (!fund.data)
    return (
      <article className={detailPage}>
        <header className={detailHead}>
          <BackButton onClick={onBack} />
        </header>
        {fund.isError ? <ErrorNote error={fund.error} what="This fund" onRetry={() => fund.refetch()} /> : <div className={skelBlock('tall')} />}
      </article>
    )

  const f = fund.data
  const src = f.kind === 'copy' ? f.sources[0] : undefined
  const sourceCodes = f.sources.map((s) => s.fund)
  const scoreHead = f.kind === 'copy' ? `In ${src?.fund}` : f.kind === 'blend' ? 'Score' : 'Bought (7d)'
  const scoreTitle = f.kind === 'copy' ? `The stock's weight in ${src?.name}` : f.kind === 'blend' ? 'Average weight across the portfolios it is built from' : undefined

  return (
    <article className={detailPage}>
      <header className={detailHead}>
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2>{f.name}</h2>
            <span className={badge()}>{TYPE_LABEL[fundType(f.kind)]}</span>
          </div>
          <p className={cx(muted, 'm-0 text-[14px]')}>{f.tagline}</p>
        </div>
        <BackButton onClick={onBack} />
      </header>

      {!f.listed && f.reason && (
        <div data-note className={note('plan')} role="status">
          <b>Not listed today.</b> {f.reason}. It returns automatically once it passes the listing rules again.
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            {(
              [
                ['1 month', f.change30d],
                ['3 months', f.change90d],
                ['6 months', f.change180d],
                ['1 year', f.change365d],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="grid gap-[2px]">
                <span className={cx(muted, small)}>{label}</span>
                <span className="text-[30px] font-semibold tracking-[-0.02em] max-phone:text-[24px]">
                  <Change value={v} />
                </span>
              </div>
            ))}
          </div>
          <span className={cx(muted, small)} title="What today's basket would have returned over each period, from each stock's daily price on CoinGecko">
            Today <Change value={f.change24h} /> ·{' '}
            {f.kind === 'buys' ? 'Trades' : 'Holdings'} as of {shortDate(f.asOf)} · rebuilt {timeAgo(f.builtAt)}
          </span>
        </div>
        <div className="grid justify-items-end gap-1 max-phone:justify-items-start">
          <button type="button" className={btn('solid')} disabled title="Buying funds is coming soon">
            Buy this fund
          </button>
          <span className={cx(muted, small)}>Coming soon: one USDC deposit, split across every stock</span>
        </div>
      </div>

      <div className={tiles}>
        <StatTile label="Stocks" value={f.holdingsCount} sub={`Up to ${f.maxNames}, none above ${pctOf(f.cap, 0)}`} />
        {f.kind === 'copy' ? (
          <StatTile label="Copies" value={src?.fund} sub={src?.name} />
        ) : f.kind === 'blend' ? (
          <StatTile label="Built from" value={f.books.join(' + ')} sub={f.sources.map((s) => s.fund).join(', ')} />
        ) : (
          <StatTile label="Built from" value="Last 7 days" sub="Buys by ARK and BlackRock DYNF" />
        )}
        {f.kind === 'copy' ? (
          <StatTile label="Holds" value={pctOf(f.copied, 0)} sub={`of ${src?.fund} by weight · ${pctOf(f.coverage, 0)} trades on Solana`} />
        ) : (
          <StatTile label="Issuers" value={f.issuers.length} sub={f.issuers.map((i) => ISSUER_LABEL[i]).join(', ')} />
        )}
        <StatTile label="Cost to buy" value={f.cost1k === null ? '—' : `${f.cost1k.toFixed(2)}%`} sub="Avg. cost of a $1,000 buy via Jupiter" />
      </div>

      {/* The allocation stays in view while scrolling the holdings, so a hovered row's share is always visible. */}
      <div className="grid gap-5">
      <section className={cx(panel, 'grid gap-3 sticky top-[76px] z-10')} aria-label="Allocation">
        <div className={sectionHead}>
          <h3>Allocation</h3>
          <span className={cx(muted, small)}>{f.rule}</span>
        </div>
        <AllocationBar items={f.holdings} show={7} tall active={active} onActive={setActive} />
      </section>

      <section className={detailSection}>
        <div className={sectionHead}>
          <h3>Holdings</h3>
          <span className={cx(muted, small)}>Prices from CoinGecko · every token checked on Jupiter · click a stock to trade it</span>
        </div>
        <div className={cx(panelFlush, tblWrap)}>
          <table className={tbl({ click: true })}>
            <thead>
              <tr>
                <th>Stock</th>
                <th className={thNum}>Weight</th>
                <th className={thNum} title={scoreTitle}>
                  {scoreHead}
                </th>
                <th className={thNum}>Price</th>
                <th className={thNum}>24h</th>
                <th className={thNum}>1M</th>
                <th className={thNum}>3M</th>
                <th className={thNum}>6M</th>
                <th className={thNum}>1Y</th>
                <th>Issuer</th>
                <th className={thNum} title="Cost of a $1,000 buy through Jupiter, price impact and fees included">$1k cost</th>
                <th>
                  <span className="sr-only">Token</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {f.holdings.map((h) => (
                <tr
                  key={h.mint}
                  className={cx('transition-colors', active === h.ticker && 'bg-surface-2')}
                  onPointerEnter={() => setActive(h.ticker)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(h.ticker)}
                  onBlur={() => setActive(null)}
                  onClick={h.rwaId ? () => onOpenStock(h.rwaId!) : undefined}
                  onKeyDown={(e) => h.rwaId && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpenStock(h.rwaId))}
                  tabIndex={h.rwaId ? 0 : undefined}
                  aria-label={h.rwaId ? `Trade ${h.name}` : undefined}
                >
                  <td>
                    <div className="flex items-center gap-[10px] min-w-[180px]">
                      <AssetIcon src={h.icon} name={h.ticker} size={26} />
                      <div className="min-w-0">
                        <div className={assetName}>{h.name}</div>
                        <div className={assetSub}>
                          {h.ticker} · {h.symbol}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className={num}>
                    <span className="inline-flex items-center gap-2 justify-end">
                      <span className="w-14 h-1 rounded-full bg-surface-3 overflow-hidden max-tablet:hidden" aria-hidden="true">
                        <span className="block h-full rounded-full bg-fg-2" style={{ width: `${Math.min(100, (h.weight / (f.holdings[0]?.weight || 1)) * 100)}%` }} />
                      </span>
                      {pctOf(h.weight)}
                    </span>
                  </td>
                  <td className={cx(num, muted)}>
                    {h.sourceWeight === null ? '—' : f.kind === 'buys' ? usdCompact(h.sourceWeight) : `${h.sourceWeight.toFixed(2)}%`}
                  </td>
                  <td className={num}>{usdPrice(h.price)}</td>
                  <td className={num}>
                    <Change value={h.change24h} />
                  </td>
                  <td className={num}>
                    <Change value={h.change30d} />
                  </td>
                  <td className={num}>
                    <Change value={h.change90d} />
                  </td>
                  <td className={num}>
                    <Change value={h.change180d} />
                  </td>
                  <td className={num}>
                    <Change value={h.change365d} />
                  </td>
                  <td className="whitespace-nowrap">
                    <span className={badge()}>{ISSUER_LABEL[h.issuer]}</span>
                  </td>
                  <td className={cx(num, muted)}>{h.cost1k === null ? '—' : `${h.cost1k.toFixed(2)}%`}</td>
                  <td className="text-right">
                    <a className="text-[12px] text-accent-text no-underline hover:underline" href={`https://solscan.io/token/${h.mint}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                      Solscan ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      </div>

      <div className="grid grid-cols-2 gap-5 max-narrow:grid-cols-1">
        <section className={cx(panel, 'grid content-start gap-3')} aria-label="What the source did">
          <div className={sectionHead}>
            <h3>{f.kind === 'copy' ? `What ${src?.fund} did` : f.kind === 'blend' ? 'What the funds did' : 'Recent buys'}</h3>
            <span className={cx(muted, small)}>
              {sourceCodes.some((c) => c.startsWith('ARK')) ? 'ARK’s daily trades' : 'Changes'}
              {sourceCodes.some((c) => !c.startsWith('ARK')) ? (sourceCodes.some((c) => c.startsWith('ARK')) ? ' and holdings changes' : ' since the previous holdings') : ''}
            </span>
          </div>
          {f.moves.length === 0 ? (
            <p className={cx(muted, 'm-0 text-[13px]')}>No changes yet. Tracking started recently; moves show up from the next published holdings.</p>
          ) : (
            <ul className="m-0 p-0 list-none grid">
              {f.moves.slice(0, 12).map((m, i) => (
                <li key={`${m.fund}-${m.date}-${m.ticker}-${m.kind}-${i}`} className="flex items-baseline justify-between gap-3 py-2 border-t border-hair first:border-t-0 text-[13px]">
                  <MoveLine m={m} showFund={sourceCodes.length > 1} />
                  <span className={cx(muted, 'tabular-nums text-[12px] whitespace-nowrap')}>
                    {m.percent !== null ? `${m.percent.toFixed(2)}% of fund` : m.shares !== null ? `${Math.abs(m.shares).toLocaleString('en-US')} sh` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={cx(panel, 'grid content-start gap-3')} aria-label="Last rebalance">
          <div className={sectionHead}>
            <h3>Last rebalance</h3>
            <span className={cx(muted, small)}>Changes against the previous build</span>
          </div>
          {f.rebalance.length === 0 ? (
            <p className={cx(muted, 'm-0 text-[13px]')}>No changes in the latest build.</p>
          ) : (
            <ul className="m-0 p-0 list-none grid">
              {f.rebalance.slice(0, 12).map((r) => (
                <li key={`${r.ticker}-${r.kind}`} className="flex items-baseline justify-between gap-3 py-2 border-t border-hair first:border-t-0 text-[13px]">
                  <span className="inline-flex items-baseline gap-[6px]">
                    <span className={cx('text-[11px] font-medium uppercase tracking-[0.04em]', r.kind === 'in' || r.kind === 'up' ? 'text-good-text' : 'text-bad-text')}>
                      {REBALANCE_LABEL[r.kind]}
                    </span>
                    <span className="font-medium">{r.ticker}</span>
                  </span>
                  <span className={cx(muted, 'tabular-nums text-[12px]')}>
                    {pctOf(r.from)} → {pctOf(r.to)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={cx(panel, 'grid gap-3')} aria-label="How this fund works">
        <h3 className="text-[15px] font-semibold">How this fund works</h3>
        <p className="m-0 text-[14px]">{f.rule}</p>
        <ul className="m-0 pl-5 grid gap-1 text-[13px] text-fg-2">
          {f.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <span className={muted}>Sources:</span>
          {f.sources.map((s) => (
            <a key={s.fund} href={s.page} target="_blank" rel="noreferrer" className="text-accent-text no-underline hover:underline">
              {s.fund} · {s.issuer} ↗
            </a>
          ))}
        </div>
        <p className={cx(muted, small, 'm-0')}>Not financial advice. Tokenized stocks track the share price; they are not the shares themselves.</p>
      </section>
    </article>
  )
}
