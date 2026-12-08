import { useState } from 'react'
import { AssetIcon } from '../../components/ui/bits'
import { BackButton } from '../../components/ui/BackButton'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import {
  assetName,
  assetSub,
  badge,
  cx,
  detail as detailPage,
  detailHead,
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
} from '../../components/ui/styles'
import { usdPrice } from '../../lib/format'
import { useFund } from './api'
import { ISSUER_LABEL, pctOf } from './format'
import { AllocationBar, MoveLine } from './parts'
import { FundChart, type Period } from './FundChart'

const REBALANCE_LABEL = { in: 'Added', out: 'Removed', up: 'Raised', down: 'Cut' } as const

export function FundDetail({ slug, onBack, onOpenStock }: { slug: string; onBack: () => void; onOpenStock: (rwaId: string) => void }) {
  const fund = useFund(slug)
  // The holding hovered in the table or the allocation bar; both highlight it.
  const [active, setActive] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('30')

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
  const src = f.sources[0]
  const isArk = !!src?.fund.startsWith('ARK')

  return (
    <article className={cx(detailPage, 'pb-20')}>
      <nav className="text-[14px] text-fg-3" aria-label="Breadcrumb">
        <button type="button" onClick={onBack} className="p-0 border-0 bg-transparent text-fg-3 cursor-pointer hover:text-fg">
          Funds
        </button>{' '}
        / <span className="text-fg">{f.name}</span>
      </nav>

      {!f.listed && f.reason && (
        <div data-note className={note('plan')} role="status">
          <b>Not listed today.</b> {f.reason}. It returns automatically once it passes the listing rules again.
        </div>
      )}

      <section className="grid grid-cols-[minmax(0,310px)_minmax(0,1fr)] gap-12 items-start max-narrow:grid-cols-1 max-narrow:gap-8" aria-label="Performance">
        <div className="grid">
          <h2 className="m-0 text-[34px] leading-[1.1] font-semibold tracking-[-0.02em] max-phone:text-[28px]">{f.name}</h2>
          <div className="mt-3 flex flex-wrap gap-[6px]">
            <span className="h-7 px-[10px] inline-flex items-center rounded-full bg-surface-2 text-[13px] font-medium">{f.holdingsCount} stocks</span>
            {src && <span className="h-7 px-[10px] inline-flex items-center rounded-full bg-surface-2 text-[13px] font-medium" title={src.name}>Copies {src.fund}</span>}
          </div>
          <div className="mt-6 text-[56px] leading-none font-semibold tracking-[-0.03em] max-phone:text-[44px]">
            <Change value={f.change24h} />
          </div>
          <p className="m-0 mt-3 text-[14px] text-fg-2">Today</p>
          <p className={cx(muted, 'm-0 mt-1 text-[14px]')}>{f.tagline}</p>

          <div className="mt-6 pt-5 border-t border-hair grid gap-2">
            <div className="flex items-center">
              {f.holdings.slice(0, 6).map((h, i) => (
                <span key={h.mint} className={cx('grid place-items-center w-8 h-8 rounded-full bg-surface ring-2 ring-surface overflow-hidden', i > 0 && '-ml-2')} title={h.name}>
                  <AssetIcon src={h.icon} name={h.ticker} size={32} />
                </span>
              ))}
              {f.holdings.length > 6 && (
                <span className="-ml-2 grid place-items-center h-8 min-w-8 px-2 rounded-full bg-surface-2 ring-2 ring-surface text-[12px] font-medium text-fg-2 tabular-nums">+{f.holdings.length - 6}</span>
              )}
            </div>
            <span className="text-[13px] text-fg-3">Top holdings</span>
          </div>
        </div>

        <FundChart slug={f.slug} name={f.name} period={period} onPeriod={setPeriod} />
      </section>

      {/* Floats over the page like a trade bar, so buying is always one tap away. */}
      <div className="fixed left-1/2 bottom-6 z-30 -translate-x-1/2 max-tablet:bottom-[calc(16px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          disabled
          className="h-12 px-7 rounded-full border-0 bg-tape-ink text-white text-[16px] font-medium shadow-[0_8px_24px_rgba(0,0,0,0.18)] cursor-not-allowed"
        >
          Buy this fund
        </button>
      </div>

      {/* The allocation stays in view while scrolling the holdings, so a hovered row's share is always visible. */}
      <div className="grid gap-5">
        <section className={cx(panel, 'grid gap-3 sticky top-[76px] z-10')} aria-label="Allocation">
          <div className={sectionHead}>
            <h3>Allocation</h3>
          </div>
          <AllocationBar items={f.holdings} show={7} tall active={active} onActive={setActive} />
        </section>

        <section className={cx(panelFlush, 'min-w-0 overflow-hidden')} aria-label="Holdings">
          <div className="flex items-center gap-2 px-5 py-4">
            <h3 className="m-0 text-[15px] font-semibold">Holdings</h3>
            <span className="min-w-[24px] h-[22px] px-[7px] grid place-items-center rounded-full bg-surface-3 text-[12px] font-medium tabular-nums text-fg-2">{f.holdings.length}</span>
          </div>
          <div className={cx(tblWrap, 'border-t border-hair')}>
            <table className={tbl({ click: true })}>
              <thead>
                <tr>
                  <th>Stock</th>
                  <th className={cx(thNum, 'w-[40%]')}>Weight</th>
                  <th className={thNum}>Price</th>
                  <th className={thNum}>Today</th>
                  <th className={thNum}>3M</th>
                  <th className={thNum}>1Y</th>
                  <th>Issuer</th>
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
                          <div className={assetSub}>{h.ticker}</div>
                        </div>
                      </div>
                    </td>
                    <td className={num}>
                      <span className="flex items-center gap-3">
                        <span className="flex-1 min-w-[60px] h-[6px] rounded-full bg-surface-3 overflow-hidden max-tablet:hidden" aria-hidden="true">
                          <span className="block h-full rounded-full bg-fg-2" style={{ width: `${Math.min(100, (h.weight / (f.holdings[0]?.weight || 1)) * 100)}%` }} />
                        </span>
                        <span className="w-[52px] shrink-0 text-right">{pctOf(h.weight)}</span>
                      </span>
                    </td>
                    <td className={num}>{usdPrice(h.price)}</td>
                    <td className={num}>
                      <Change value={h.change24h} />
                    </td>
                    <td className={num}>
                      <Change value={h.change90d} />
                    </td>
                    <td className={num}>
                      <Change value={h.change365d} />
                    </td>
                    <td className="whitespace-nowrap">
                      <span className={badge()}>{ISSUER_LABEL[h.issuer]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid gap-3">
        <details className={cx(panelFlush, 'group/c')}>
          <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="m-0 text-[15px] font-semibold">What {src?.fund} did</h3>
              <span className={cx(muted, small)}>{isArk ? 'ARK’s daily trades' : 'Changes since the previous holdings'}</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fg-3 transition-transform duration-200 group-open/c:rotate-180" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="grid content-start gap-3 px-5 pb-5">
          {f.moves.length === 0 ? (
            <p className={cx(muted, 'm-0 text-[13px]')}>No changes yet. Tracking started recently; moves show up from the next published holdings.</p>
          ) : (
            <ul className="m-0 p-0 list-none grid">
              {f.moves.slice(0, 12).map((m, i) => (
                <li key={`${m.fund}-${m.date}-${m.ticker}-${m.kind}-${i}`} className="flex items-baseline justify-between gap-3 py-2 border-t border-hair first:border-t-0 text-[13px]">
                  <MoveLine m={m} showFund={false} />
                  <span className={cx(muted, 'tabular-nums text-[12px] whitespace-nowrap')}>
                    {m.percent !== null ? `${m.percent.toFixed(2)}% of fund` : m.shares !== null ? `${Math.abs(m.shares).toLocaleString('en-US')} sh` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
          </div>
        </details>

        <details className={cx(panelFlush, 'group/c')}>
          <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="m-0 text-[15px] font-semibold">Last rebalance</h3>
              <span className={cx(muted, small)}>Changes against the previous build</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fg-3 transition-transform duration-200 group-open/c:rotate-180" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="grid content-start gap-3 px-5 pb-5">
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
          </div>
        </details>
      </div>

      <details className={cx(panelFlush, 'group/c')}>
        <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
          <h3 className="m-0 text-[15px] font-semibold">How this fund works</h3>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fg-3 transition-transform duration-200 group-open/c:rotate-180" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </summary>
        <div className="grid content-start gap-3 px-5 pb-5">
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
        </div>
      </details>
    </article>
  )
}
