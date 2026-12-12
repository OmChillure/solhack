import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { TapeAvatar } from '../../components/TapeAvatar'
import { AssetIcon, CopyButton } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { badge, cx, muted, panel, panelFlush, skelBlock, small } from '../../components/ui/styles'
import { useRwaMarkets } from '../../hooks/queries'
import { shortAddr, timeAgo, usdCompact } from '../../lib/format'
import { useFunds, type FundTop } from '../funds/api'
import { usePortfolio, usePortfolioChart, type Holding } from './api'
import { DEMO_ON, DEMO_ROWS, demoSeries } from './demo'
import { WithdrawDialog } from './WithdrawDialog'
import { NetWorthCard } from './NetWorth'

export const PORTFOLIO_PERIODS = [
  { key: '1', label: '1D', long: '24 hours' },
  { key: '7', label: '1W', long: '1 week' },
  { key: '30', label: '1M', long: '1 month' },
  { key: '90', label: '3M', long: '3 months' },
  { key: '180', label: '6M', long: '6 months' },
  { key: '365', label: '1Y', long: '1 year' },
  { key: 'max', label: 'All', long: 'all time' },
] as const
export type PortfolioPeriod = (typeof PORTFOLIO_PERIODS)[number]['key']
const PERIOD_WORDS: Record<PortfolioPeriod, string> = { '1': 'today', '7': 'this week', '30': 'this month', '90': 'past 3 months', '180': 'past 6 months', '365': 'past year', max: 'all time' }

export type Sector = 'fund' | 'stock' | 'etf' | 'commodity' | 'crypto' | 'cash'
const SECTORS: { id: Sector; label: string; color: string }[] = [
  { id: 'fund', label: 'Funds', color: 'var(--tape-ink, #3d3e43)' },
  { id: 'stock', label: 'Stocks', color: 'var(--series-1)' },
  { id: 'etf', label: 'ETFs', color: 'var(--series-3)' },
  { id: 'commodity', label: 'Commodities', color: '#c99a2e' },
  { id: 'crypto', label: 'Crypto', color: '#8b7cf6' },
  { id: 'cash', label: 'Cash', color: '#b4b5bc' },
]
const SECTOR_LABEL = Object.fromEntries(SECTORS.map((s) => [s.id, s.label])) as Record<Sector, string>

/** One line of the portfolio, whether from the wallet or the demo. */
export interface Row {
  id: string
  name: string
  symbol: string
  ticker: string | null
  icon: string | null
  sector: Sector
  value: number
  change24h: number | null
  /** What it's up or down against what was paid; null for cash or tokens sent in. */
  pnl: number | null
  coinId?: string | null
  /** The token's Solana mint, for withdrawals; absent in the demo. */
  mint?: string
  /** For a fund: its biggest holdings, whose logos stand in for one. */
  fundTop?: FundTop[]
}

const usd = (v: number) =>
  Math.abs(v) >= 1e6 ? usdCompact(v) : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const signed = (v: number) => `${v > 0.005 ? '+' : v < -0.005 ? '−' : ''}${usd(Math.abs(v))}`


/** The signed-in user's Tape wallet: what it's worth, how it has done, what it holds. Prices from CoinGecko. */
export function PortfolioView({ onOpenCoin }: { onOpenCoin: (id: string) => void }) {
  const portfolio = usePortfolio()
  const [period, setPeriod] = useState<PortfolioPeriod>('30')
  const [receive, setReceive] = useState(false)
  const [withdraw, setWithdraw] = useState(false)
  const p = portfolio.data
  const markets = useRwaMarkets(undefined, 'market_cap_desc')
  const funds = useFunds()
  const chart = usePortfolioChart(period, !DEMO_ON && !!p && p.totalValue > 0)

  // Ticker → the asset's type and icon, to sort stock tokens into stocks, ETFs and commodities.
  const byTicker = useMemo(() => {
    const m = new Map<string, { type: Sector; image: string; name: string }>()
    for (const page of markets.data?.pages ?? []) for (const a of page) if (!m.has(a.symbol.toUpperCase())) m.set(a.symbol.toUpperCase(), { type: a.asset_type, image: a.image, name: a.name })
    return m
  }, [markets.data])

  const rows: Row[] = useMemo(() => {
    const fundTop = (name: string) => funds.data?.funds.find((f) => f.name === name)?.top
    if (DEMO_ON) return DEMO_ROWS.map((r) => ({ ...r, fundTop: r.sector === 'fund' ? fundTop(r.name) : undefined, icon: r.ticker ? (byTicker.get(r.ticker)?.image ?? null) : r.sector === 'cash' ? 'https://coin-images.coingecko.com/coins/images/6319/large/usdc.png' : null }))
    return (p?.holdings ?? []).map((h: Holding) => {
      const known = h.ticker ? byTicker.get(h.ticker.toUpperCase()) : undefined
      const sector: Sector = h.kind === 'cash' ? 'cash' : h.kind === 'crypto' ? 'crypto' : (known?.type ?? 'stock')
      return { id: h.mint, name: h.name, symbol: h.symbol, ticker: h.ticker, icon: h.icon ?? known?.image ?? null, sector, value: h.value, change24h: h.change24h, pnl: h.kind === 'cash' ? null : h.unrealizedPnl, coinId: h.coinId, mint: h.mint }
    })
  }, [p, byTicker, funds.data])

  const total = rows.reduce((s, r) => s + r.value, 0)
  const series = DEMO_ON ? demoSeries(period, total) : (chart.data?.series ?? [])
  const wallet = p?.wallet ?? null

  if (portfolio.isError && !DEMO_ON) return <ErrorNote error={portfolio.error} what="Your portfolio" onRetry={() => portfolio.refetch()} />
  if (!p && !DEMO_ON)
    return (
      <section className="grid gap-5" aria-busy="true" aria-label="Portfolio">
        <div className={skelBlock('sm')} />
        <div className={skelBlock('tall')} />
      </section>
    )

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5 min-w-0 animate-fade" aria-label="Portfolio">
      {DEMO_ON && (
        <div data-note className="rounded-[12px] bg-[rgba(61,123,240,0.10)] px-4 py-3 text-[13px] text-accent-text" role="status">
          <b>Demo data.</b> Made-up holdings to preview this page. Remove <code>demo=1</code> from the address to see your wallet.
        </div>
      )}

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <TapeAvatar address={wallet ?? (DEMO_ON ? 'demo-vault' : null)} size={44} />
          <div className="flex flex-col items-start gap-[2px] min-w-0">
            <VaultName id={wallet ?? 'demo'} fallback={wallet ? shortAddr(wallet, 4, 4) : 'Demo vault'} />
            <span className={cx(muted, small, 'flex items-center gap-1')}>
              {wallet ? <span className="font-mono">{shortAddr(wallet, 4, 4)}</span> : 'Tape wallet'}
              {wallet && <CopyButton text={wallet} label="Copy address" />}
              <span>· Solana{p?.updatedAt && !DEMO_ON ? ` · prices updated ${timeAgo(p.updatedAt)}` : ''}</span>
            </span>
          </div>
        </div>
      </header>

      <NetWorthCard
        total={total}
        series={series}
        periods={PORTFOLIO_PERIODS}
        period={period}
        onPeriod={setPeriod}
        periodWords={PERIOD_WORDS[period]}
        loading={!DEMO_ON && chart.isLoading}
        pnl={DEMO_ON ? { unrealized: rows.reduce((t, r) => t + (r.pnl ?? 0), 0), realized: 184.5 } : p?.pnl}
        actions={
          <>
            <ActionTile label="Receive" onClick={() => setReceive(true)} disabled={!wallet}>
            <path d="M12 4v14M6 12l6 6 6-6" />
          </ActionTile>
          <ActionTile label="Withdraw" onClick={() => setWithdraw(true)} disabled={!DEMO_ON && !rows.some((r) => r.symbol === 'USDC' && r.value > 0)}>
            <path d="M12 20V6M6 12l6-6 6 6" />
          </ActionTile>
          </>
        }
        empty={
          total > 0 ? undefined : (
            <span className="flex flex-wrap items-center gap-3 text-[14px] text-fg-3">
              No data yet.
              <button type="button" onClick={() => setReceive(true)} disabled={!wallet} className="h-8 px-3 rounded-full border-0 bg-tape-ink text-[13px] font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50">
                Deposit
              </button>
            </span>
          )
        }
      />

      {total > 0 && (
        <>
          <Breakdown rows={rows} total={total} />
          <div className="grid grid-cols-2 gap-5 items-start max-[1099px]:grid-cols-1">
            <TopHoldings rows={rows} total={total} onOpenCoin={onOpenCoin} />
            <HeatMap rows={rows} />
          </div>
        </>
      )}

      {receive && wallet && <ReceiveDialog wallet={wallet} onClose={() => setReceive(false)} />}
      {withdraw && <WithdrawDialog demo={DEMO_ON} onClose={() => setWithdraw(false)} />}
    </section>
  )
}

const nameKey = (id: string) => `tape:vault-name:${id}`

/** The vault's name: click it to edit in place (Enter or clicking away saves, Escape cancels). Kept in this browser. */
function VaultName({ id, fallback }: { id: string; fallback: string }) {
  const [name, setName] = useState(() => localStorage.getItem(nameKey(id)) ?? '')
  const [draft, setDraft] = useState<string | null>(null)
  useEffect(() => setName(localStorage.getItem(nameKey(id)) ?? ''), [id])

  const save = () => {
    if (draft === null) return
    const v = draft.trim().slice(0, 32)
    if (v) localStorage.setItem(nameKey(id), v)
    else localStorage.removeItem(nameKey(id))
    setName(v)
    setDraft(null)
  }

  if (draft !== null)
    return (
      <input
        autoFocus
        value={draft}
        maxLength={32}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
          if (e.key === 'Escape') setDraft(null)
        }}
        onFocus={(e) => e.currentTarget.select()}
        placeholder={fallback}
        aria-label="Vault name"
        className="w-[260px] max-w-full h-8 -ml-2 px-2 rounded-[8px] border border-hair-strong bg-surface text-[17px] font-semibold text-fg outline-none placeholder:text-fg-3"
      />
    )
  return (
    <button
      type="button"
      onClick={() => setDraft(name)}
      title="Rename"
      aria-label={`Vault name: ${name || fallback}. Click to rename`}
      className="group/name inline-flex items-center gap-2 h-8 -ml-2 px-2 rounded-[8px] border-0 bg-transparent text-[17px] font-semibold text-fg cursor-text hover:bg-surface-2"
    >
      <span className="truncate whitespace-nowrap max-w-[min(60vw,360px)]">{name || fallback}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fg-3 opacity-60 group-hover/name:opacity-100" aria-hidden="true">
        <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />
      </svg>
    </button>
  )
}

function ActionTile({ label, onClick, disabled, children }: { label: string; onClick?: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'relative grid content-between justify-items-start w-[96px] h-[72px] p-3 rounded-[14px] border-0 bg-surface-2 text-[14px] font-medium text-fg transition-colors',
        disabled ? 'cursor-not-allowed text-fg-3' : 'cursor-pointer hover:bg-surface-3 active:scale-[0.98]',
      )}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
      {label}
    </button>
  )
}

/** What the wallet holds by kind: funds, stocks, ETFs, commodities, crypto and cash. */
function Breakdown({ rows, total }: { rows: Row[]; total: number }) {
  const parts = SECTORS.map((s) => ({ ...s, value: rows.filter((r) => r.sector === s.id).reduce((a, r) => a + r.value, 0) })).filter((s) => s.value > 0)
  return (
    <section className={cx(panel, 'grid gap-5')} aria-label="Breakdown">
      <h3 className="m-0 text-[15px] font-semibold">Breakdown</h3>
      <div className="flex h-3 gap-[3px]" role="img" aria-label={parts.map((s) => `${s.label} ${((s.value / total) * 100).toFixed(1)}%`).join(', ')}>
        {parts.map((s) => (
          <span key={s.id} className="h-full rounded-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />
        ))}
      </div>
      <dl className="m-0 grid grid-cols-3 gap-x-6 gap-y-4 max-tablet:grid-cols-2">
        {parts.map((s) => (
          <div key={s.id} className="flex items-start gap-[10px] min-w-0">
            <span className="mt-[6px] w-[9px] h-[9px] rounded-full shrink-0" style={{ background: s.color }} aria-hidden="true" />
            <div className="grid min-w-0">
              <dt className="text-[14px] font-medium">{s.label}</dt>
              <dd className="m-0 flex items-baseline gap-2 text-[13px] tabular-nums">
                <span>{usd(s.value)}</span>
                <span className="text-fg-3">{((s.value / total) * 100).toFixed(1)}%</span>
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  )
}

function TopHoldings({ rows, total, onOpenCoin }: { rows: Row[]; total: number; onOpenCoin: (id: string) => void }) {
  const [all, setAll] = useState(false)
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  const shown = all ? sorted : sorted.slice(0, 6)
  return (
    <section className={cx(panelFlush, 'min-w-0')} aria-label="Top holdings">
      <div className="flex items-center gap-2 px-5 py-4">
        <h3 className="m-0 text-[15px] font-semibold">Top holdings</h3>
        <span className="min-w-[24px] h-[22px] px-[7px] grid place-items-center rounded-full bg-surface-3 text-[12px] font-medium tabular-nums text-fg-2">{rows.length}</span>
      </div>
      <div className="flex items-center gap-3 px-5 py-2 border-t border-hair text-[12px] text-fg-3">
        <span className="flex-1">Asset</span>
        <span className="w-[112px] text-right max-phone:hidden">Profit / loss</span>
        <span className="w-[104px] text-right max-phone:w-auto">Value</span>
      </div>
      <ul className="m-0 p-0 list-none border-t border-hair">
        {shown.map((r) => {
          const open = r.coinId ? () => onOpenCoin(r.coinId!) : undefined
          return (
            <li key={r.id} className="border-b border-hair last:border-b-0">
              <div
                className={cx('flex items-center gap-3 px-5 py-3', open && 'cursor-pointer hover:bg-surface-2')}
                onClick={open}
                onKeyDown={(e) => open && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open())}
                tabIndex={open ? 0 : undefined}
                role={open ? 'button' : undefined}
              >
                {r.fundTop?.length ? <FundLogo top={r.fundTop} /> : <AssetIcon src={r.icon} name={r.name} size={32} />}
                <div className="grid min-w-0 flex-1">
                  <span className="text-[14px] font-medium truncate">{r.name}</span>
                  <span className="flex items-center gap-[6px] text-[12px] text-fg-3">
                    {r.symbol}
                    <span className={cx(badge(), 'max-phone:hidden')}>{SECTOR_LABEL[r.sector]}</span>
                  </span>
                </div>
                <div className="max-phone:hidden">
                  <HoldingPnl pnl={r.pnl} value={r.value} />
                </div>
                <div className="grid justify-items-end w-[104px] max-phone:w-auto">
                  <span className="text-[14px] font-semibold tabular-nums">{usd(r.value)}</span>
                  <span className="flex items-baseline gap-2 text-[12px] tabular-nums max-phone:hidden">
                    <span className="text-fg-3">{((r.value / total) * 100).toFixed(1)}%</span>
                    {r.sector !== 'cash' && <Change value={r.change24h} />}
                  </span>
                  {r.pnl != null && (
                    <span className={cx('hidden max-phone:inline-flex items-center gap-1 text-[12px] font-medium tabular-nums', r.pnl >= -0.005 ? 'text-good-text' : 'text-bad-text')}>
                      <svg width="7" height="7" viewBox="0 0 10 10" aria-hidden="true" className={r.pnl >= -0.005 ? '' : 'rotate-180'}>
                        <path d="M5 1.5 9 8H1z" fill="currentColor" />
                      </svg>
                      {r.pnl >= -0.005 ? '+' : '−'}
                      {usd(Math.abs(r.pnl))}
                    </span>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      {rows.length > 6 && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
          className="flex w-full items-center justify-center gap-2 h-12 border-0 border-t border-hair bg-transparent text-[13px] font-medium text-fg-2 cursor-pointer hover:bg-surface-2 hover:text-fg"
        >
          {all ? 'Show top 6' : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  )
}

/** One holding's profit or loss, up or down, with its return on what it cost. */
function HoldingPnl({ pnl, value }: { pnl: number | null; value: number }) {
  if (pnl == null) return <span className="w-[112px] text-right text-[13px] text-fg-3">—</span>
  const up = pnl >= -0.005
  const cost = value - pnl
  const pct = cost > 0 ? (pnl / cost) * 100 : null
  return (
    <div className={cx('grid justify-items-end w-[112px] tabular-nums', up ? 'text-good-text' : 'text-bad-text')}>
      <span className="inline-flex items-center gap-1 text-[13px] font-semibold">
        <svg width="8" height="8" viewBox="0 0 10 10" aria-hidden="true" className={up ? '' : 'rotate-180'}>
          <path d="M5 1.5 9 8H1z" fill="currentColor" />
        </svg>
        {up ? '+' : '−'}
        {usd(Math.abs(pnl))}
      </span>
      {pct != null && <span className="text-[12px]">{up ? '+' : '−'}{Math.abs(pct).toFixed(2)}%</span>}
    </div>
  )
}

/** A fund's mark: its three biggest holdings' logos, clustered in one 32px spot. */
function FundLogo({ top }: { top: FundTop[] }) {
  const [a, b, c] = top
  const at = 'absolute rounded-full ring-2 ring-surface'
  return (
    <span className="relative block w-8 h-8 shrink-0" aria-hidden="true">
      {a && <span className={cx(at, 'left-0 top-0')}><AssetIcon src={a.icon} name={a.ticker} size={19} /></span>}
      {b && <span className={cx(at, 'right-0 top-[3px]')}><AssetIcon src={b.icon} name={b.ticker} size={16} /></span>}
      {c && <span className={cx(at, 'left-[9px] bottom-0')}><AssetIcon src={c.icon} name={c.ticker} size={17} /></span>}
    </span>
  )
}

/* ── gainers and losers ── */

type Tile = { r: Row; x: number; y: number; w: number; h: number }

/** Squarified treemap: rows of tiles laid along the shorter side, keeping tiles close to square. */
function squarify(items: { r: Row; v: number }[], x: number, y: number, w: number, h: number): Tile[] {
  const out: Tile[] = []
  let rest = [...items]
  while (rest.length) {
    const short = Math.min(w, h)
    const sum = rest.reduce((a, i) => a + i.v, 0)
    const scale = (w * h) / sum
    let row: typeof rest = []
    let best = Infinity
    for (const it of rest) {
      const next = [...row, it]
      const s = next.reduce((a, i) => a + i.v * scale, 0)
      const worst = Math.max(...next.map((i) => Math.max((short * short * i.v * scale) / (s * s), (s * s) / (short * short * i.v * scale))))
      if (worst > best) break
      best = worst
      row = next
    }
    const rowArea = row.reduce((a, i) => a + i.v * scale, 0)
    const thick = rowArea / short
    let off = 0
    for (const it of row) {
      const len = (it.v * scale) / thick
      out.push(w >= h ? { r: it.r, x, y: y + off, w: thick, h: len } : { r: it.r, x: x + off, y, w: len, h: thick })
      off += len
    }
    if (w >= h) {
      x += thick
      w -= thick
    } else {
      y += thick
      h -= thick
    }
    rest = rest.slice(row.length)
  }
  return out
}

/** Today's movers, sized by what you hold and coloured by how far they moved. */
function HeatMap({ rows }: { rows: Row[] }) {
  const movers = rows.filter((r) => r.sector !== 'cash' && r.value > 0).sort((a, b) => b.value - a.value)
  const W = 100
  const H = 64
  const tiles = squarify(movers.map((r) => ({ r, v: r.value })), 0, 0, W, H)
  const [hover, setHover] = useState<string | null>(null)
  useEffect(() => setHover(null), [rows])
  const shade = (c: number | null) => {
    if (c == null) return 'var(--surface-2)'
    const k = Math.min(1, Math.abs(c) / 4)
    return c >= 0 ? `color-mix(in srgb, var(--good) ${22 + k * 58}%, var(--surface))` : `color-mix(in srgb, var(--bad) ${22 + k * 58}%, var(--surface))`
  }
  return (
    <section className={cx(panel, 'grid gap-4')} aria-label="Gainers and losers">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-[15px] font-semibold">Gainers &amp; losers</h3>
        <span className={cx(muted, small)}>24h</span>
      </div>
      <div className="relative w-full aspect-[100/64] overflow-hidden rounded-[10px]">
        {tiles.map((t) => {
          const c = t.r.change24h
          const moved = c != null ? t.r.value - t.r.value / (1 + c / 100) : null
          const big = t.w > 16 && t.h > 12
          return (
            <div
              key={t.r.id}
              className={cx('absolute grid place-content-center text-center p-1 border-2 border-surface transition-[filter] duration-150 cursor-default', hover === t.r.id && 'brightness-95')}
              style={{ left: `${t.x}%`, top: `${(t.y / H) * 100}%`, width: `${t.w}%`, height: `${(t.h / H) * 100}%`, background: shade(c), borderRadius: 10 }}
              onPointerEnter={() => setHover(t.r.id)}
              onPointerLeave={() => setHover(null)}
              title={`${t.r.name}: ${c == null ? 'no change data' : `${c > 0 ? '+' : ''}${c.toFixed(2)}%`}`}
            >
              <span className={cx('font-semibold leading-tight truncate', big ? 'text-[14px]' : 'text-[11px]')}>{t.r.sector === 'fund' ? t.r.name : (t.r.ticker ?? t.r.symbol)}</span>
              {big && moved != null && <span className="text-[12px] tabular-nums opacity-80">{signed(moved)}</span>}
              {big && c != null && <span className="text-[11px] tabular-nums opacity-70">{`${c > 0 ? '+' : ''}${c.toFixed(2)}%`}</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ReceiveDialog({ wallet, onClose }: { wallet: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4 animate-fade" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Receive" className="w-full max-w-[420px] grid gap-4 rounded-[16px] border border-hair bg-surface p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="m-0 text-[16px] font-semibold">Receive</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="grid place-items-center w-8 h-8 rounded-full border-0 bg-surface-2 text-fg-2 cursor-pointer hover:text-fg">
            ✕
          </button>
        </div>
        <p className={cx(muted, 'm-0 text-[14px]')}>Your Tape wallet address on Solana. Tokens sent from other networks won’t arrive.</p>
        <div className="flex items-start gap-2 rounded-[12px] bg-surface-2 p-4">
          <code className="flex-1 min-w-0 font-mono text-[14px] leading-6 break-all">{wallet}</code>
          <CopyButton text={wallet} label="Copy address" />
        </div>
      </div>
    </div>
  )
}
