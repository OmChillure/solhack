import { useMemo, useState } from 'react'
import { PriceChart } from '../../components/charts/PriceChart'
import { AssetIcon, CopyButton, Segmented, StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { asset, assetName, assetSub, badge, cx, detailSection, muted, num, panel, sectionHead, skelBlock, small, tbl, tblWrap, thNum, tiles } from '../../components/ui/styles'
import { RANGES, type Range } from '../../lib/constants'
import { pct, shortAddr, timeAgo, usdCompact, usdPrice } from '../../lib/format'
import { ISSUER_LABEL } from '../funds/format'
import { AllocationBar } from '../funds/parts'
import type { IssuerId } from '../funds/api'
import { usePortfolio, usePortfolioChart, type Holding, type HoldingKind } from './api'

const usd = (v: number) =>
  Math.abs(v) >= 1e6 ? usdCompact(v) : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Chart axis and tooltip: $837.2K for big values, cents for small ones. */
const chartUsd = (v: number) => (Math.abs(v) >= 10_000 ? usdCompact(v) : usd(v))

/** "+$1,234.56" / "−$12.00", coloured by sign; the sign carries the meaning, colour only repeats it. */
function Signed({ value, className }: { value: number | null | undefined; className?: string }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return <span className={cx('text-fg-2', className)}>—</span>
  const tone = value > 0.005 ? 'text-good-text' : value < -0.005 ? 'text-bad-text' : 'text-fg-2'
  return <span className={cx('tabular-nums whitespace-nowrap', tone, className)}>{`${value > 0.005 ? '+' : value < -0.005 ? '−' : ''}${usd(Math.abs(value))}`}</span>
}

const KIND_LABEL: Record<HoldingKind, string> = { stock: 'Stocks', crypto: 'Crypto', cash: 'Cash' }

/** Unrealized P&L as a share of what the holding cost. */
const pnlPct = (h: Holding) => (h.unrealizedPnl !== null && h.value - h.unrealizedPnl > 0 ? (h.unrealizedPnl / (h.value - h.unrealizedPnl)) * 100 : null)

/** The user's Tape wallet: what it holds, what it's worth, and how it has done. Prices and P&L from CoinGecko. */
export function PortfolioView({ onOpenCoin }: { onOpenCoin: (id: string) => void }) {
  const portfolio = usePortfolio()
  const [days, setDays] = useState<Range>('30')
  const p = portfolio.data
  const chart = usePortfolioChart(days, !!p && p.totalValue > 0)

  const split = useMemo(() => {
    if (!p || p.totalValue <= 0) return []
    const by = new Map<HoldingKind, number>()
    for (const h of p.holdings) by.set(h.kind, (by.get(h.kind) ?? 0) + h.value)
    return (['stock', 'crypto', 'cash'] as const).filter((k) => by.get(k)).map((k) => ({ kind: k, weight: by.get(k)! / p.totalValue }))
  }, [p])

  const rangeChange = useMemo(() => {
    const s = chart.data?.series
    if (!s || s.length < 2) return null
    const first = s[0]![1]
    const last = s[s.length - 1]![1]
    return { usd: last - first, pct: first > 0 ? (last / first - 1) * 100 : null }
  }, [chart.data])

  if (portfolio.isError) return <ErrorNote error={portfolio.error} what="Your portfolio" onRetry={() => portfolio.refetch()} />
  if (!p)
    return (
      <section className="grid gap-5" aria-busy="true" aria-label="Portfolio">
        <div className={skelBlock('sm')} />
        <div className={tiles}>
          {Array.from({ length: 4 }, (_, i) => (
            <StatTile key={i} label="" value="" loading />
          ))}
        </div>
        <div className={skelBlock('tall')} />
      </section>
    )

  const rangeLabel = RANGES.find((r) => r.value === days)?.label ?? ''
  const stocks = p.holdings.filter((h) => h.kind === 'stock').length

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-6 min-w-0 animate-fade" aria-label="Portfolio">
      <header className="grid gap-1">
        <h2 className="text-[20px] font-semibold tracking-[-0.01em]">Portfolio</h2>
        <p className={cx(muted, small, 'm-0 flex flex-wrap items-center gap-x-2 gap-y-1')}>
          <span>Your Tape wallet on Solana</span>
          <code title={p.wallet}>{shortAddr(p.wallet, 4, 4)}</code>
          <CopyButton text={p.wallet} label="Copy" />
          {p.updatedAt && <span>· prices updated {timeAgo(p.updatedAt)}</span>}
        </p>
      </header>

      {p.holdings.length === 0 ? (
        <EmptyWallet wallet={p.wallet} />
      ) : (
        <>
          <div className="grid gap-1">
            <span className="text-[38px] font-semibold tracking-[-0.02em] tabular-nums max-phone:text-[30px]">{usd(p.totalValue)}</span>
            <span className="flex flex-wrap items-baseline gap-2 text-[14px]">
              <Signed value={p.change24h.usd} />
              <Change value={p.change24h.pct} />
              <span className={muted}>today</span>
            </span>
          </div>

          <div className={cx(tiles, '[&_[data-tile-value]]:text-[19px]')}>
            <StatTile
              label="Profit / loss on holdings"
              value={<Signed value={p.pnl?.unrealized} />}
              sub="What you hold now vs. what you paid"
            />
            <StatTile label="Realized profit / loss" value={<Signed value={p.pnl?.realized} />} sub="From everything you've sold" />
            <StatTile
              label={`Change, ${rangeLabel}`}
              value={chart.isPending ? <span className={muted}>…</span> : <Signed value={rangeChange?.usd} />}
              sub={rangeChange?.pct != null ? pct(rangeChange.pct) : undefined}
            />
            <StatTile label="Holdings" value={String(p.holdings.length)} sub={`${stocks} stock token${stocks === 1 ? '' : 's'}`} />
          </div>

          <section className={cx(panel, detailSection)} aria-label="Value over time">
            <div className={sectionHead}>
              <h3>Value</h3>
              <Segmented<Range> variant="tabs" label="Chart range" value={days} onChange={setDays} options={RANGES.map((r) => ({ ...r }))} />
            </div>
            {chart.isError ? (
              <ErrorNote error={chart.error} what="Value history" onRetry={() => chart.refetch()} />
            ) : chart.isPending ? (
              <div className={skelBlock()} />
            ) : (
              <>
                <PriceChart series={chart.data.series} label="Your current holdings, valued at each day's prices (USD)" format={chartUsd} valueLabel="Value" />
                {chart.data.coverage < 0.99 && (
                  <p className={cx(muted, small, 'm-0')}>
                    {pct((1 - chart.data.coverage) * 100, 0).replace('+', '')} of the wallet has no price history and is counted at today's value.
                  </p>
                )}
              </>
            )}
          </section>

          <section className={cx(panel, 'grid gap-3')} aria-label="Allocation">
            <div className={sectionHead}>
              <h3>Allocation</h3>
              <span className={cx(muted, small)}>{split.map((s) => `${KIND_LABEL[s.kind]} ${pct(s.weight * 100, 0).replace('+', '')}`).join(' · ')}</span>
            </div>
            <AllocationBar items={p.holdings.map((h) => ({ ticker: h.ticker ?? h.symbol, weight: h.value / p.totalValue }))} total={p.holdings.length} show={6} tall />
          </section>

          <section className={detailSection} aria-label="Holdings">
            <div className={sectionHead}>
              <h3>Holdings</h3>
              {p.hidden > 0 && <span className={cx(muted, small)}>{p.hidden} tokens worth under a cent or without a price are hidden</span>}
            </div>
            <div className={cx(tblWrap, 'border border-hair rounded-[10px]')}>
              <table className={tbl({ click: true })}>
                <thead>
                  <tr>
                    <th>Asset</th>
                    <th className={thNum}>Price</th>
                    <th className={thNum}>24h</th>
                    <th className={thNum}>Amount</th>
                    <th className={thNum}>Value</th>
                    <th className={thNum} title="Average price you paid, from your swaps">
                      Avg buy
                    </th>
                    <th className={thNum} title="What you hold now vs. what you paid for it">
                      Profit / loss
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {p.holdings.map((h) => (
                    <HoldingRow key={h.mint} h={h} total={p.totalValue} onOpen={h.coinId ? () => onOpenCoin(h.coinId!) : undefined} />
                  ))}
                </tbody>
              </table>
            </div>
            <p className={cx(muted, small, 'm-0')}>
              Prices, profit and loss from CoinGecko. Profit and loss count your swaps on Solana; a token sent to the wallet has no buy price.
            </p>
          </section>
        </>
      )}
    </section>
  )
}

function HoldingRow({ h, total, onOpen }: { h: Holding; total: number; onOpen?: () => void }) {
  // A dollar is a dollar: profit and loss on stablecoins is noise.
  const cash = h.kind === 'cash'
  const gain = cash ? null : pnlPct(h)
  return (
    <tr
      onClick={onOpen}
      onKeyDown={(e) => onOpen && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={onOpen ? `Open ${h.name}` : undefined}
    >
      <td>
        <div className={asset}>
          <AssetIcon src={h.icon} name={h.symbol} size={28} />
          <div className="min-w-0">
            <div className={assetName}>{h.name}</div>
            <div className={assetSub}>
              {h.symbol}
              {h.kind === 'stock' && h.issuer && <span className={badge('stock')}>{ISSUER_LABEL[h.issuer as IssuerId] ?? h.issuer}</span>}
              {h.kind === 'cash' && <span className={badge()}>Cash</span>}
            </div>
          </div>
        </div>
      </td>
      <td className={num}>{usdPrice(h.price)}</td>
      <td className={num}>
        <Change value={h.change24h} />
      </td>
      <td className={cx(num, muted)}>{h.amount.toLocaleString('en-US', { maximumSignificantDigits: 6 })}</td>
      <td className={num}>
        <div className="font-semibold">{usd(h.value)}</div>
        <div className={cx(small, 'text-fg-3')}>{pct((h.value / total) * 100, 1).replace('+', '')}</div>
      </td>
      <td className={cx(num, muted)}>{h.avgBuyPrice === null || cash ? '—' : usdPrice(h.avgBuyPrice)}</td>
      <td className={num}>
        <Signed value={cash ? null : h.unrealizedPnl} className="block" />
        {gain !== null && (
          <span className={small}>
            <Change value={gain} />
          </span>
        )}
      </td>
    </tr>
  )
}

function EmptyWallet({ wallet }: { wallet: string }) {
  return (
    <section className={cx(panel, 'grid justify-items-start gap-3 py-8')}>
      <h3 className="text-[18px] font-semibold">Your wallet is empty</h3>
      <p className={cx(muted, 'm-0 max-w-[60ch]')}>
        Send SOL or USDC on Solana to your Tape wallet, then buy stock tokens from Assets or copy a fund. Your holdings, their value over time and your
        profit and loss show up here.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="py-1 px-2 rounded-[6px] bg-surface-3 text-[13px] break-all">{wallet}</code>
        <CopyButton text={wallet} label="Copy address" />
      </div>
    </section>
  )
}
