import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { TapeAvatar } from '../../components/TapeAvatar'
import { AssetIcon, CopyButton, Segmented } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { badge, cx, muted, panelFlush, skelBlock, small } from '../../components/ui/styles'
import { useRwaMarkets } from '../../hooks/queries'
import { shortAddr, timeAgo, usdCompact } from '../../lib/format'
import { useFunds, type FundTop, type IssuerId } from '../funds/api'
import { ISSUER_LABEL } from '../funds/format'
import { usePortfolio, usePortfolioChart, type ChartScope, type Holding } from './api'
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
  /** For a stock token: whose token it is (xStocks, Ondo…). */
  issuer?: string | null
  /** For a fund: its slug, and its biggest holdings, whose logos stand in for one. */
  slug?: string
  fundTop?: FundTop[]
}

type Tab = 'assets' | 'funds'
const TABS: { value: Tab; label: string }[] = [
  { value: 'assets', label: 'Assets' },
  { value: 'funds', label: 'Funds' },
]
const SCOPES: { value: ChartScope; label: string; title: string }[] = [
  { value: 'all', label: 'Overall', title: 'Net worth' },
  { value: 'stocks', label: 'Stocks', title: 'Stocks' },
  { value: 'funds', label: 'Funds', title: 'Funds' },
]
const inScope = (scope: ChartScope) => (r: Row) => (scope === 'all' ? true : scope === 'funds' ? r.sector === 'fund' : r.sector !== 'fund' && r.sector !== 'cash')
const inTab = (tab: Tab) => (r: Row) => (tab === 'funds' ? r.sector === 'fund' : r.sector !== 'fund')

const usd = (v: number) =>
  Math.abs(v) >= 1e6 ? usdCompact(v) : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })


/** The signed-in user's Tape wallet: what it's worth, how it has done, what it holds. Balances from Solana, prices from Jupiter. */
export function PortfolioView({ onOpenCoin, onOpenFund }: { onOpenCoin: (id: string) => void; onOpenFund: (slug: string) => void }) {
  const portfolio = usePortfolio()
  const [period, setPeriod] = useState<PortfolioPeriod>('30')
  const [tab, setTab] = useState<Tab>('assets')
  const [scope, setScope] = useState<ChartScope>('all')
  const [receive, setReceive] = useState(false)
  const [withdraw, setWithdraw] = useState(false)
  const p = portfolio.data
  const markets = useRwaMarkets(undefined, 'market_cap_desc')
  const funds = useFunds()
  const chart = usePortfolioChart(period, scope, !DEMO_ON && !!p && p.totalValue > 0)

  // Ticker → the asset's type and icon, to sort stock tokens into stocks, ETFs and commodities.
  const byTicker = useMemo(() => {
    const m = new Map<string, { type: Sector; image: string; name: string }>()
    for (const page of markets.data?.pages ?? []) for (const a of page) if (!m.has(a.symbol.toUpperCase())) m.set(a.symbol.toUpperCase(), { type: a.asset_type, image: a.image, name: a.name })
    return m
  }, [markets.data])

  // Stocks, funds and cash. Other crypto (SOL for fees and the like) is listed on the Profile page.
  const rows: Row[] = useMemo(() => {
    const top = (pick: (f: { slug: string; name: string }) => boolean) => funds.data?.funds.find(pick)?.top
    if (DEMO_ON)
      return DEMO_ROWS.filter((r) => r.sector !== 'crypto').map((r) => ({ ...r, fundTop: r.sector === 'fund' ? top((f) => f.name === r.name) : undefined, icon: r.ticker ? (byTicker.get(r.ticker)?.image ?? null) : r.sector === 'cash' ? 'https://coin-images.coingecko.com/coins/images/6319/large/usdc.png' : null }))
    const fundRows: Row[] = (p?.funds ?? []).map((f) => ({ id: `fund:${f.slug}`, name: f.name, symbol: 'Tape fund', ticker: null, icon: null, sector: 'fund', value: f.value, change24h: f.change24h, pnl: f.pnl, slug: f.slug, fundTop: top((x) => x.slug === f.slug) }))
    const assetRows: Row[] = (p?.holdings ?? [])
      .filter((h: Holding) => h.kind !== 'crypto')
      .map((h: Holding) => {
        const known = h.ticker ? byTicker.get(h.ticker.toUpperCase()) : undefined
        const sector: Sector = h.kind === 'cash' ? 'cash' : (known?.type ?? 'stock')
        return { id: h.mint, name: h.name, symbol: h.symbol, ticker: h.ticker, icon: h.icon ?? known?.image ?? null, sector, value: h.value, change24h: h.change24h, pnl: null, coinId: h.coinId, mint: h.mint, issuer: h.issuer }
      })
    return [...fundRows, ...assetRows]
  }, [p, byTicker, funds.data])

  const total = rows.reduce((s, r) => s + r.value, 0)
  // The card shows how the chosen part has done: everything, the stocks, or the funds.
  const shownTotal = rows.filter(inScope(scope)).reduce((s, r) => s + r.value, 0)
  const series = shownTotal <= 0 ? [] : DEMO_ON ? demoSeries(period, shownTotal) : (chart.data?.series ?? [])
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
        total={shownTotal}
        label={SCOPES.find((x) => x.value === scope)!.title}
        switcher={total > 0 ? <Segmented value={scope} options={SCOPES} onChange={setScope} label="Show performance of" /> : undefined}
        series={series}
        periods={PORTFOLIO_PERIODS}
        period={period}
        onPeriod={setPeriod}
        periodWords={PERIOD_WORDS[period]}
        loading={!DEMO_ON && chart.isLoading}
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
          total > 0 ? (
            shownTotal > 0 ? undefined : (
              <span className="text-[14px] text-fg-3">{scope === 'funds' ? 'No funds yet. Buy one from the Funds tab.' : 'No stocks yet.'}</span>
            )
          ) : (
            <span className="flex flex-wrap items-center gap-3 text-[14px] text-fg-3">
              No data yet.
              <button type="button" onClick={() => setReceive(true)} disabled={!wallet} className="h-8 px-3 rounded-full border-0 bg-tape-ink text-[13px] font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50">
                Deposit
              </button>
            </span>
          )
        }
      />

      {total > 0 && <TopHoldings rows={rows.filter(inTab(tab))} total={total} tab={tab} onTab={setTab} onOpenCoin={onOpenCoin} onOpenFund={onOpenFund} />}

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

function TopHoldings({
  rows,
  total,
  tab,
  onTab,
  onOpenCoin,
  onOpenFund,
}: {
  rows: Row[]
  total: number
  tab: Tab
  onTab: (t: Tab) => void
  onOpenCoin: (id: string) => void
  onOpenFund: (slug: string) => void
}) {
  const [all, setAll] = useState(false)
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  const shown = all ? sorted : sorted.slice(0, 6)
  return (
    <section className={cx(panelFlush, 'min-w-0')} aria-label="Top holdings">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-2">
          <h3 className="m-0 text-[15px] font-semibold">Top holdings</h3>
          <span className="min-w-[24px] h-[22px] px-[7px] grid place-items-center rounded-full bg-surface-3 text-[12px] font-medium tabular-nums text-fg-2">{rows.length}</span>
        </div>
        <Segmented value={tab} options={TABS} onChange={(t) => (onTab(t), setAll(false))} label="Show" />
      </div>
      {!rows.length && (
        <p className={cx(muted, 'm-0 px-5 py-8 border-t border-hair text-[14px] text-center')}>{tab === 'funds' ? 'No funds yet. Buy one from the Funds tab.' : 'No stocks yet.'}</p>
      )}
      <ul className="m-0 p-0 list-none border-t border-hair empty:hidden">
        {shown.map((r) => {
          const open = r.slug ? () => onOpenFund(r.slug!) : r.coinId ? () => onOpenCoin(r.coinId!) : undefined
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
                    {r.issuer && <span className={badge()}>{ISSUER_LABEL[r.issuer as IssuerId] ?? r.issuer}</span>}
                  </span>
                </div>
                <div className="grid justify-items-end">
                  <span className="text-[14px] font-semibold tabular-nums">{usd(r.value)}</span>
                  <span className="flex items-baseline gap-2 text-[12px] tabular-nums">
                    <span className="text-fg-3">{((r.value / total) * 100).toFixed(1)}%</span>
                    {r.sector !== 'cash' && <Change value={r.change24h} />}
                  </span>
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
