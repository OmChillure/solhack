import { useSignTransaction, useWallets } from '@privy-io/react-auth/solana'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AssetIcon, SideSwitch } from '../../components/ui/bits'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useConnect } from '../../hooks/useConnect'
import { executeSwap, useSwapOrder, useTokenScale, useWalletBalance } from '../../hooks/queries'
import { useTapeWallet } from '../../hooks/useTapeWallet'
import { usdPrice } from '../../lib/format'
import {
  base64ToBytes,
  bytesToBase64,
  fromUnits,
  type Scale,
  scaleDown,
  scaleUp,
  shortUnits,
  SOL_MINT,
  solscanTx,
  toUnits,
  UNSCALED,
  USDC_MINT,
} from '../../lib/solana'
import { badge, cx, linkish, muted, note, panel, small } from '../../components/ui/styles'
import type { Side, SwapTarget } from './SwapDialog'
import { refreshPortfolio } from '../portfolio/api'

/** Below this, the wallet can't reliably pay network fees and new token-account rent. */
const MIN_SOL_FOR_FEES = 3_000_000n // 0.003 SOL
const USDC_ICON = 'https://coin-images.coingecko.com/coins/images/6319/large/usdc.png'
const SLIPPAGE = [1, 5, 10] as const
/** Bounds for a typed slippage cap, in percent. */
const SLIP_MIN = 0.1
const SLIP_MAX = 50

type Status =
  | { kind: 'idle' }
  | { kind: 'signing' }
  | { kind: 'done'; signature: string; side: Side; paid: string; got: string; gotUsd: number | null; version: SwapTarget }
  | { kind: 'error'; message: string }

function swapError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/reject|denied|cancel|closed|exited/i.test(msg)) return 'You cancelled the transaction.'
  if (/blockhash/i.test(msg)) return 'The quote expired before it was sent. Try again.'
  if (/slippage|0x1771|exceeds desired|expired|stale/i.test(msg)) return 'The price moved before the swap landed. Try again.'
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance to cover the swap and network fees.'
  return msg || 'The swap failed.'
}

/**
 * Trade one of an asset's Solana versions, inline on the asset page. One side is always USDC,
 * the other is one of `versions`; nothing else can be picked. The Tape wallet signs; Jupiter fills.
 * The slippage cap is enforced here: an order that allows more, or a price that moves past it
 * before signing, is not signed.
 */
export function SwapCard({ versions, mint, best, onPick }: { versions: SwapTarget[]; mint: string; best?: string; onPick: (mint: string) => void }) {
  const qc = useQueryClient()
  const { authenticated, connect } = useConnect()
  const tape = useTapeWallet()
  const { wallets } = useWallets()
  const wallet = wallets.find((w) => w.address === tape?.address)
  const { signTransaction } = useSignTransaction()
  const owner = tape?.address ?? null

  const [side, setSide] = useState<Side>('buy')
  const [amount, setAmount] = useState('')
  const [debounced, setDebounced] = useState('')
  const [exact, setExact] = useState<{ text: string; raw: bigint } | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [slippage, setSlippage] = useState(1)
  // The custom field's text while typing; empty when a preset is chosen.
  const [customSlip, setCustomSlip] = useState('')
  const [settings, setSettings] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(amount), 400)
    return () => clearTimeout(t)
  }, [amount])

  const version = versions.find((v) => v.mint === mint) ?? versions[0]!
  const tokenBal = useWalletBalance(owner, version.mint)
  const usdcBal = useWalletBalance(owner, USDC_MINT)
  const solBal = useWalletBalance(owner, SOL_MINT)
  const tokenScale = useTokenScale(version.mint).data ?? null

  const buying = side === 'buy'
  const usdc = { mint: USDC_MINT, symbol: 'USDC', decimals: 6 as number | null, balance: usdcBal.data?.amount ?? 0n, scale: UNSCALED as Scale | null, loading: usdcBal.isPending }
  const token = { mint: version.mint, symbol: version.symbol, decimals: tokenBal.data?.decimals ?? null, balance: tokenBal.data?.amount ?? 0n, scale: tokenScale, loading: tokenBal.isPending }
  const from = buying ? usdc : token
  const to = buying ? token : usdc

  const typed = from.decimals == null || !from.scale ? null : toUnits(debounced, from.decimals)
  const raw = exact && exact.text === debounced ? exact.raw : typed && from.scale ? scaleDown(typed, from.scale) : null
  const units = raw && raw > 0n ? raw : null
  const tooMuch = units != null && units > from.balance
  const lowSol = solBal.data != null && solBal.data.amount < MIN_SOL_FOR_FEES

  const busy = status.kind === 'signing'
  const quote = useSwapOrder(units && owner && !tooMuch ? { inputMint: from.mint, outputMint: to.mint, amount: units.toString(), taker: owner } : null, busy || status.kind === 'done')
  const q = quote.data
  const outScale = to.scale ?? UNSCALED
  const getText = q ? shortUnits(scaleUp(q.outAmount, outScale), q.outputToken.decimals) : units && !tooMuch && quote.isFetching ? '…' : ''
  // How far below the quoted amount Jupiter lets the fill land, in percent.
  const quoteSlip = q && BigInt(q.outAmount) > 0n ? (1 - Number(q.minOutAmount) / Number(q.outAmount)) * 100 : 0
  const overCap = !!q && quoteSlip > slippage + 0.001

  const balText = (b: typeof from) => (b.loading ? '…' : b.decimals == null ? `0 ${b.symbol}` : b.scale ? `${shortUnits(scaleUp(b.balance, b.scale), b.decimals)} ${b.symbol}` : '…')

  const setText = (text: string) => {
    setExact(null)
    setAmount(text)
    setDebounced(text)
    if (!busy) setStatus({ kind: 'idle' })
  }
  const setShare = (pct: number) => {
    if (from.decimals == null || !from.scale) return
    const v = (from.balance * BigInt(pct)) / 100n
    const text = v > 0n ? fromUnits(scaleUp(v, from.scale), from.decimals) : ''
    setText(text)
    if (v > 0n) setExact({ text, raw: v })
  }
  const flip = () => {
    setSide(buying ? 'sell' : 'buy')
    setText('')
  }

  async function submit() {
    if (!wallet || !q) return
    const shown = BigInt(q.outAmount)
    const paid = `${amount} ${from.symbol}`
    setStatus({ kind: 'signing' })
    try {
      // A fresh order right before signing, so the price and blockhash still hold.
      const fresh = await quote.refetch()
      if (!fresh.data) throw fresh.error ?? new Error('Could not get a fresh price')
      if (BigInt(fresh.data.outAmount) * 10_000n < shown * BigInt(Math.round(10_000 - slippage * 100))) {
        setStatus({ kind: 'error', message: `The price moved by more than your ${slippage}% cap. Check the new amount and confirm again.` })
        return
      }
      const { signedTransaction } = await signTransaction({ transaction: base64ToBytes(fresh.data.transaction), wallet, chain: 'solana:mainnet' })
      const { signature } = await executeSwap(bytesToBase64(signedTransaction), fresh.data.requestId)
      setStatus({
        kind: 'done',
        signature,
        side,
        paid,
        got: `${shortUnits(scaleUp(fresh.data.outAmount, outScale), fresh.data.outputToken.decimals)} ${to.symbol}`,
        gotUsd: fresh.data.outUsd,
        version,
      })
      setAmount('')
      setDebounced('')
      setExact(null)
      qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
      refreshPortfolio(qc)
    } catch (err) {
      setStatus({ kind: 'error', message: swapError(err) })
    }
  }

  let action: string
  if (!authenticated) action = 'Sign in to trade'
  else if (!owner) action = 'Creating your wallet…'
  else if (!units) action = 'Enter an amount'
  else if (tooMuch) action = `Not enough ${from.symbol}`
  else if (busy) action = 'Confirm in wallet…'
  else if (!q) action = 'Getting best price…'
  else if (overCap) action = `Slippage above your ${slippage}% cap`
  else action = 'Trade'
  const ready = authenticated && !!wallet && !!q && !tooMuch && !busy && !overCap

  const versionChip = <VersionMenu versions={versions} value={version.mint} best={best} onChange={(m) => (onPick(m), setText(''))} disabled={busy} />
  const usdcChip = <FixedChip symbol="USDC" image={USDC_ICON} />
  const shareBtn = 'p-0 border-0 bg-transparent text-[12px] font-semibold text-fg-2 cursor-pointer hover:text-fg disabled:opacity-40 disabled:cursor-default'

  return (
    <aside className={cx(panel, 'flex flex-col gap-4')} aria-label="Trade">
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <SideSwitch value={side} onChange={(v) => v !== side && !busy && flip()} />
        </div>
        <button
          type="button"
          aria-label="Trade settings"
          aria-expanded={settings}
          onClick={() => setSettings((v) => !v)}
          className={cx('shrink-0 inline-flex items-center gap-[6px] h-10 px-3 rounded-[10px] border-0 text-[13px] font-medium tabular-nums cursor-pointer', settings ? 'bg-surface-3 text-fg' : 'bg-surface-2 text-fg-2 hover:text-fg')}
        >
          {slippage}%
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
          </svg>
        </button>
        {settings && (
          <Popover onClose={() => setSettings(false)} className="right-0 top-12 w-[260px] p-4 grid gap-3">
            <div className="grid gap-1">
              <span className="text-[14px] font-semibold">Max slippage</span>
              <span className={cx(muted, small)}>The most the price can move before the trade stops.</span>
            </div>
            <div className="grid grid-cols-4 gap-[6px]" role="radiogroup" aria-label="Max slippage">
              {SLIPPAGE.map((s) => {
                const on = !customSlip && slippage === s
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => (setSlippage(s), setCustomSlip(''), setSettings(false))}
                    className={cx('h-9 rounded-[10px] border-0 text-[14px] font-semibold tabular-nums cursor-pointer', on ? 'bg-tape-ink text-white' : 'bg-surface-2 text-fg-2 hover:text-fg')}
                  >
                    {s}%
                  </button>
                )
              })}
              <label
                className={cx(
                  'relative flex items-center h-9 rounded-[10px] pl-2 pr-[6px] text-[14px] font-semibold tabular-nums',
                  customSlip ? 'bg-surface border border-fg text-fg' : 'bg-surface-2 text-fg-2 border border-transparent focus-within:border-hair-strong',
                )}
              >
                <input
                  inputMode="decimal"
                  placeholder="Custom"
                  value={customSlip}
                  onChange={(e) => {
                    const text = e.target.value.replace(/[^\d.]/g, '').slice(0, 5)
                    setCustomSlip(text)
                    const n = Number(text)
                    if (text && Number.isFinite(n) && n >= SLIP_MIN && n <= SLIP_MAX) setSlippage(n)
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && setSettings(false)}
                  aria-label="Custom slippage in percent"
                  className="w-0 min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] font-semibold text-fg outline-none placeholder:text-fg-3 placeholder:font-medium"
                />
                {customSlip && <span className="text-fg-3">%</span>}
              </label>
            </div>
            {customSlip && (Number(customSlip) < SLIP_MIN || Number(customSlip) > SLIP_MAX) && (
              <span className="text-[12px] text-bad-text">
                Between {SLIP_MIN}% and {SLIP_MAX}%. Still using {slippage}%.
              </span>
            )}
          </Popover>
        )}
      </div>

      {status.kind === 'done' ? (
        <Done status={status} onAgain={() => setStatus({ kind: 'idle' })} />
      ) : (
        <>
          <div className="relative grid gap-1">
            <Box
              label="You pay"
              right={
                authenticated && owner ? (
                  <span className="inline-flex items-center gap-[6px]">
                    <span className="tabular-nums">{balText(from)}</span>
                    <button type="button" className={shareBtn} disabled={busy || from.balance === 0n} onClick={() => setShare(50)}>
                      50%
                    </button>
                    <button type="button" className={shareBtn} disabled={busy || from.balance === 0n} onClick={() => setShare(100)}>
                      Max
                    </button>
                  </span>
                ) : null
              }
              foot={q?.inUsd ? `≈ ${usdPrice(q.inUsd)}` : undefined}
            >
              <input
                className="w-0 min-w-0 flex-1 bg-transparent border-0 p-0 text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums text-fg placeholder:text-fg-3 focus:outline-none"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                disabled={busy}
                onChange={(e) => {
                  setExact(null)
                  setAmount(e.target.value.replace(/[^\d.]/g, ''))
                  if (!busy) setStatus({ kind: 'idle' })
                }}
                aria-label={`Amount of ${from.symbol}`}
              />
              {buying ? usdcChip : versionChip}
            </Box>

            <button
              type="button"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[1] grid place-items-center w-9 h-9 rounded-full border-4 border-surface bg-surface-2 text-fg-2 cursor-pointer hover:text-fg disabled:cursor-default"
              onClick={flip}
              disabled={busy}
              aria-label={buying ? `Pay with ${version.symbol} instead` : 'Pay with USDC instead'}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
              </svg>
            </button>

            <Box
              label="You get"
              right={authenticated && owner ? <span className="tabular-nums">{balText(to)}</span> : null}
              foot={q?.outUsd ? `≈ ${usdPrice(q.outUsd)}` : undefined}
            >
              <span className={cx('min-w-0 flex-1 truncate text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums', !getText && 'text-fg-3')}>{getText || '0.00'}</span>
              {buying ? versionChip : usdcChip}
            </Box>
          </div>

          {authenticated && owner && lowSol && <p className={cx(muted, small, 'm-0')}>Network fees need about 0.003 SOL in your Tape wallet.</p>}
          {units && !tooMuch && quote.isError && <ErrorNote error={quote.error} what="A price" onRetry={() => quote.refetch()} />}
          {status.kind === 'error' && (
            <div data-note className={note('error')} role="alert">
              {status.message}
            </div>
          )}

          <button
            type="button"
            className={cx(
              'w-full h-12 rounded-[10px] border-0 text-[15px] font-semibold transition-opacity',
              !authenticated || ready ? 'bg-tape-ink text-white cursor-pointer hover:opacity-90' : 'bg-surface-2 text-fg-3 cursor-not-allowed',
            )}
            disabled={authenticated && !ready}
            onClick={authenticated ? submit : connect}
          >
            {action}
          </button>

          {q && (
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-[6px] text-[13px] [&_dd]:m-0 [&_dd]:text-right [&_dd]:tabular-nums [&_dt]:text-fg-3">
              <dt>You get at least</dt>
              <dd>
                {shortUnits(scaleUp(q.minOutAmount, outScale), q.outputToken.decimals)} {to.symbol}
              </dd>
              <dt>Max slippage</dt>
              <dd className={cx(overCap && 'text-bad-text')}>
                {slippage}%{overCap && ` (quote allows ${quoteSlip.toFixed(1)}%)`}
              </dd>
              <dt>Fees</dt>
              <dd>
                {q.feeBps / 100}% · {q.gasless ? 'no network fee' : `${shortUnits(String(q.networkFeeLamports), 9)} SOL network`}
              </dd>
            </dl>
          )}
        </>
      )}
    </aside>
  )
}

/** What the card shows once a trade lands: what came in, what went out, and the transaction. */
function Done({ status, onAgain }: { status: Extract<Status, { kind: 'done' }>; onAgain: () => void }) {
  const gotToken = status.side === 'buy'
  return (
    <div className="grid gap-4 animate-fade" role="status">
      <div className="grid gap-4 rounded-[12px] bg-surface-2 p-4">
        <div className="flex items-center gap-2 text-[13px] font-medium text-good-text">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12 5 5 9-10" />
          </svg>
          Trade complete
        </div>
        <div className="flex items-center gap-3">
          <AssetIcon src={gotToken ? status.version.image : USDC_ICON} name={status.got} size={36} />
          <div className="grid min-w-0">
            <span className="text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums truncate">+{status.got}</span>
            {status.gotUsd != null && <span className={cx(muted, 'mt-1 text-[13px] tabular-nums')}>≈ {usdPrice(status.gotUsd)}</span>}
          </div>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-[6px] text-[13px] [&_dd]:m-0 [&_dd]:text-right [&_dt]:text-fg-3">
        <dt>Paid</dt>
        <dd className="tabular-nums">{status.paid}</dd>
        <dt>Version</dt>
        <dd>
          {status.version.symbol} · {status.version.issuer}
        </dd>
        <dt>Transaction</dt>
        <dd>
          <a className={linkish} href={solscanTx(status.signature)} target="_blank" rel="noreferrer">
            View on Solscan ↗
          </a>
        </dd>
      </dl>
      <button type="button" className="w-full h-12 rounded-[10px] border-0 bg-tape-ink text-[15px] font-semibold text-white cursor-pointer hover:opacity-90" onClick={onAgain}>
        Trade again
      </button>
    </div>
  )
}

function Box({ label, right, children, foot }: { label: string; right?: ReactNode; children: ReactNode; foot?: string }) {
  return (
    <div className="grid gap-3 min-w-0 rounded-[12px] border border-hair bg-surface px-4 pt-3 pb-2 focus-within:border-hair-strong">
      <div className="flex items-center justify-between gap-2 text-[13px] text-fg-3">
        <span>{label}</span>
        {right}
      </div>
      <div className="flex items-center gap-3 min-w-0">{children}</div>
      <div className="min-h-[16px] text-[12px] leading-4 text-fg-3 tabular-nums">{foot ?? ''}</div>
    </div>
  )
}

function FixedChip({ symbol, image }: { symbol: string; image?: string | null }) {
  return (
    <span className="inline-flex flex-none items-center gap-2 h-9 pl-1 pr-3 rounded-full bg-surface-2 text-[14px] font-semibold">
      <AssetIcon src={image} name={symbol} size={26} />
      {symbol}
    </span>
  )
}

/** A floating panel that closes on Escape or a click outside it. */
function Popover({ onClose, className, children }: { onClose: () => void; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: PointerEvent) => ref.current && !ref.current.parentElement?.contains(e.target as Node) && onClose()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key)
    }
  }, [onClose])
  return (
    <div ref={ref} className={cx('absolute z-[5] rounded-[12px] border border-hair bg-surface shadow-[0_12px_32px_rgba(0,0,0,0.10)] animate-fade', className)}>
      {children}
    </div>
  )
}

/** The asset's own versions only, in a Tape-styled menu. */
function VersionMenu({ versions, value, best, onChange, disabled }: { versions: SwapTarget[]; value: string; best?: string; onChange: (mint: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const v = versions.find((x) => x.mint === value) ?? versions[0]!
  const many = versions.length > 1
  if (!many) return <FixedChip symbol={v.symbol} image={v.image} />
  return (
    <span className="relative flex-none">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cx('inline-flex items-center gap-2 h-9 pl-1 pr-[10px] rounded-full border-0 text-[14px] font-semibold text-fg cursor-pointer', open ? 'bg-surface-3' : 'bg-surface-2 hover:bg-surface-3')}
      >
        <AssetIcon src={v.image} name={v.symbol} size={26} />
        {v.symbol}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cx('text-fg-3 transition-transform duration-200', open && 'rotate-180')} aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <Popover onClose={() => setOpen(false)} className="right-0 top-11 w-[288px] p-[6px]">
          <div role="listbox" aria-label="Version" className="grid">
            {versions.map((x) => {
              const on = x.mint === v.mint
              return (
                <button
                  key={x.mint}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => (onChange(x.mint), setOpen(false))}
                  className={cx('flex items-center gap-3 w-full px-[10px] py-2 rounded-[8px] border-0 text-left cursor-pointer', on ? 'bg-surface-2' : 'bg-transparent hover:bg-surface-2')}
                >
                  <AssetIcon src={x.image} name={x.symbol} size={28} />
                  <span className="grid min-w-0 flex-1">
                    <span className="flex items-center gap-[6px] text-[14px] font-semibold text-fg">
                      {x.symbol}
                      {x.mint === best && <span className={badge('best')}>Most for your money</span>}
                    </span>
                    <span className="text-[12px] text-fg-3 truncate">{x.issuer}</span>
                  </span>
                  {on && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fg" aria-hidden="true">
                      <path d="m5 12 5 5 9-10" />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>
        </Popover>
      )}
    </span>
  )
}
