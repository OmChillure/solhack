import { useSignTransaction, useWallets } from '@privy-io/react-auth/solana'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AssetIcon, Segmented } from '../../components/ui/bits'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useConnect } from '../../hooks/useConnect'
import { executeSwap, useSwapOrder, useTokenPrices, useTokenScale, useWalletBalance } from '../../hooks/queries'
import { useTapeWallet } from '../../hooks/useTapeWallet'
import { shortAddr, usdPrice } from '../../lib/format'
import {
  base64ToBytes,
  bytesToBase64,
  fromUnits,
  quoteAssetsFor,
  type QuoteAsset,
  type Scale,
  scaleDown,
  scaleFactor,
  scaleUp,
  shortUnits,
  SOL_MINT,
  solscanTx,
  spendable,
  stillGood,
  STABLE_MINTS,
  toUnits,
  UNSCALED,
  USDC_MINT,
  USDT_MINT,
} from '../../lib/solana'
import { btn, CARET, cx, linkish, miniBtn, muted, note, select, skelBlock, small } from '../../components/ui/styles'

export type Side = 'buy' | 'sell'

export interface SwapTarget {
  /** The tokenized version's Solana mint. */
  mint: string
  /** Its CoinGecko id, for the USD price shown before a quote arrives. */
  coinId: string
  symbol: string
  issuer: string
  image?: string | null
}

type Status = { kind: 'idle' } | { kind: 'signing' } | { kind: 'done'; signature: string } | { kind: 'error'; message: string }

/** One-tap amounts when buying, by what you pay with. */
const DOLLARS = ['10', '25', '50', '100'].map((v) => ({ label: `$${v}`, value: v }))
const PRESETS: Record<string, { label: string; value: string }[]> = {
  [USDC_MINT]: DOLLARS,
  [USDT_MINT]: DOLLARS,
  [SOL_MINT]: ['0.1', '0.25', '0.5', '1'].map((v) => ({ label: `${v} SOL`, value: v })),
}

/** Below this, the wallet can't reliably pay network fees and new token-account rent. */
const MIN_SOL_FOR_FEES = 3_000_000n // 0.003 SOL

const sig6 = (n: number) => n.toLocaleString('en-US', { maximumSignificantDigits: 6 })

/** Wallet errors in words. */
function swapError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/reject|denied|cancel|closed|exited/i.test(msg)) return 'You cancelled the transaction.'
  if (/blockhash/i.test(msg)) return 'The quote expired before it was sent. Try again.'
  if (/slippage|0x1771|exceeds desired|expired|stale/i.test(msg)) return 'The price moved before the swap landed. Try again.'
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance to cover the swap and network fees.'
  return msg || 'The swap failed.'
}

/** The token chip on the right of a pay/get box: a picker for USDC/USDT/SOL, a fixed chip for the issuer's token (or a lone quote asset). */
function TokenChip({ symbol, image, pick, disabled }: { symbol: string; image?: string | null; pick?: { value: string; options: readonly QuoteAsset[]; onChange: (v: string) => void }; disabled?: boolean }) {
  if (pick && pick.options.length > 1)
    return (
      <select className={cx(select, 'w-[104px] h-10 rounded-full font-semibold')} style={CARET} value={pick.value} onChange={(e) => pick.onChange(e.target.value)} disabled={disabled} aria-label="Token">
        {pick.options.map((a) => (
          <option key={a.mint} value={a.mint}>
            {a.symbol}
          </option>
        ))}
      </select>
    )
  return (
    <span className="inline-flex flex-none items-center gap-2 h-10 pl-[6px] pr-3 rounded-full border border-hair bg-surface-2 font-semibold">
      <AssetIcon src={image} name={symbol} size={26} />
      {symbol}
    </span>
  )
}

function Box({ label, right, children, foot }: { label: string; right?: ReactNode; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-2 min-w-0 rounded-[12px] border border-hair bg-surface-2 p-3">
      <div className={cx(muted, small, 'flex items-center justify-between gap-2')}>
        <span>{label}</span>
        {right}
      </div>
      <div className="flex items-center gap-3 min-w-0">{children}</div>
      {foot && <div className={cx(muted, small, 'min-h-[18px]')}>{foot}</div>}
    </div>
  )
}

/**
 * Buy or sell one Solana tokenized version with the user's Tape wallet through Jupiter. The wallet
 * only signs; the backend hands the signed transaction to Jupiter, which adds a market maker's
 * signature when one fills the order and lands it.
 */
export function SwapDialog({ target, initialSide, onClose }: { target: SwapTarget; initialSide: Side; onClose: () => void }) {
  const titleId = useId()
  const amountRef = useRef<HTMLInputElement>(null)
  const qc = useQueryClient()

  const { authenticated, connect } = useConnect()
  const tape = useTapeWallet()
  const { wallets } = useWallets()
  const wallet = wallets.find((w) => w.address === tape?.address)
  const { signTransaction } = useSignTransaction()

  const [side, setSide] = useState<Side>(initialSide)
  const [quoteMint, setQuoteMint] = useState<string>(USDC_MINT)
  const [amount, setAmount] = useState('')
  const [debounced, setDebounced] = useState('')
  /** The exact raw amount behind text a Max/% button wrote, so selling everything leaves no dust. */
  const [exact, setExact] = useState<{ text: string; raw: bigint } | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  useEffect(() => {
    const t = setTimeout(() => setDebounced(amount), 400)
    return () => clearTimeout(t)
  }, [amount])

  useEffect(() => {
    amountRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && status.kind !== 'signing' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, status.kind])

  const quoteAssets = quoteAssetsFor(target.mint, target.issuer)
  const quoteAsset = quoteAssets.find((a) => a.mint === quoteMint)!
  const owner = tape?.address ?? null

  const tokenBal = useWalletBalance(owner, target.mint)
  const quoteBal = useWalletBalance(owner, quoteMint)
  const solBal = useWalletBalance(owner, SOL_MINT)
  const market = useTokenPrices([target.coinId], 'usd')
  // Amounts are shown as wallets show them (raw × the mint's multiplier) but swapped in raw units.
  const tokenScale = useTokenScale(target.mint).data ?? null

  const buying = side === 'buy'
  const from: { mint: string; symbol: string; decimals: number | null; balance: bigint; scale: Scale | null } = buying
    ? { mint: quoteMint, symbol: quoteAsset.symbol, decimals: quoteAsset.decimals, balance: quoteBal.data?.amount ?? 0n, scale: UNSCALED }
    : { mint: target.mint, symbol: target.symbol, decimals: tokenBal.data?.decimals ?? null, balance: tokenBal.data?.amount ?? 0n, scale: tokenScale }
  const to = buying ? { mint: target.mint, symbol: target.symbol, scale: tokenScale } : { mint: quoteMint, symbol: quoteAsset.symbol, scale: UNSCALED }

  const typed = from.decimals == null || !from.scale ? null : toUnits(debounced, from.decimals)
  const raw = exact && exact.text === debounced ? exact.raw : typed && from.scale ? scaleDown(typed, from.scale) : null
  const units = raw && raw > 0n ? raw : null
  const canSpend = spendable(from.balance, from.mint === SOL_MINT)
  const tooMuch = units != null && units > canSpend
  // Enough SOL for the swap but not for the network fee on top.
  const needsFeeSol = tooMuch && units != null && units <= from.balance
  const lowSol = solBal.data != null && solBal.data.amount < MIN_SOL_FOR_FEES

  const busy = status.kind === 'signing'
  const quote = useSwapOrder(
    units && owner && !tooMuch ? { inputMint: from.mint, outputMint: to.mint, amount: units.toString(), taker: owner } : null,
    busy || status.kind === 'done',
  )
  const q = quote.data

  // The token's USD price, per token as wallets count it: from the live quote when there is one,
  // else CoinGecko. CoinGecko prices a split Ondo token per raw unit (NFLXon at 10× NFLX), so it
  // is only used where the multiplier is a dividend-sized one.
  const tokenSide = q ? (buying ? q.outputToken : q.inputToken) : null
  const cgUsd = tokenScale && Math.abs(scaleFactor(tokenScale) - 1) < 0.2 ? (market.data?.[0]?.current_price ?? null) : null
  const tokenUsd = tokenSide?.priceUSD ?? cgUsd

  const fromBalLoading = buying ? quoteBal.isPending : tokenBal.isPending
  const fromBalText = fromBalLoading ? '…' : from.decimals == null ? `0 ${from.symbol}` : from.scale ? `${shortUnits(scaleUp(from.balance, from.scale), from.decimals)} ${from.symbol}` : '…'

  const setText = (text: string) => {
    setExact(null)
    setAmount(text)
    setDebounced(text)
    if (status.kind !== 'signing') setStatus({ kind: 'idle' })
  }

  /** Share of the balance, keeping some SOL back for fees. */
  const setShare = (pct: number) => {
    if (from.decimals == null || !from.scale) return
    const v = (canSpend * BigInt(pct)) / 100n
    const text = v > 0n ? fromUnits(scaleUp(v, from.scale), from.decimals) : ''
    setText(text)
    if (v > 0n) setExact({ text, raw: v })
  }

  const switchSide = (s: Side) => {
    setSide(s)
    setText('')
  }

  async function submit() {
    if (!wallet || !q) return
    const shown = q.outAmount
    setStatus({ kind: 'signing' })
    try {
      // A fresh order right before signing, so the price and blockhash still hold.
      const fresh = await quote.refetch()
      if (!fresh.data) throw fresh.error ?? new Error('Could not get a fresh price')
      if (!stillGood(shown, fresh.data.outAmount)) {
        setStatus({ kind: 'error', message: 'The price moved by more than 1%. Check the new amount and confirm again.' })
        return
      }
      const { signedTransaction } = await signTransaction({
        transaction: base64ToBytes(fresh.data.transaction),
        wallet,
        chain: 'solana:mainnet',
      })
      const { signature } = await executeSwap(bytesToBase64(signedTransaction), fresh.data.requestId)
      setStatus({ kind: 'done', signature })
      setAmount('')
      setDebounced('')
      setExact(null)
      qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
    } catch (err) {
      setStatus({ kind: 'error', message: swapError(err) })
    }
  }

  // ── what the boxes and rate line say ──
  const payUsd = q?.inUsd ?? (buying && STABLE_MINTS.has(quoteMint) && units ? Number(debounced) : !buying && units && tokenUsd ? Number(debounced) * tokenUsd : null)
  const outScale = to.scale ?? UNSCALED
  const getText = q ? shortUnits(scaleUp(q.outAmount, outScale), q.outputToken.decimals) : units && !tooMuch && quote.isFetching ? '…' : '0'

  /** "$1 ≈ 0.00398 TSLAx" when buying, "1 TSLAx ≈ $251.20" when selling: shown before any amount is typed. */
  const headlineRate = tokenUsd ? (buying ? `$1 ≈ ${sig6(1 / tokenUsd)} ${target.symbol}` : `1 ${target.symbol} ≈ ${usdPrice(tokenUsd)}`) : null
  /** The exact rate this quote gets, in the tokens being swapped. */
  const liveRate = q
    ? (() => {
        const f = Number(fromUnits(scaleUp(q.inAmount, from.scale ?? UNSCALED), q.inputToken.decimals))
        const t = Number(fromUnits(scaleUp(q.outAmount, outScale), q.outputToken.decimals))
        return f > 0 ? `1 ${from.symbol} = ${sig6(t / f)} ${to.symbol}` : null
      })()
    : null

  let action: string
  if (!units) action = buying ? `Enter how much ${from.symbol} to spend` : `Enter how much ${target.symbol} to sell`
  else if (needsFeeSol) action = 'Leave 0.01 SOL for network fees'
  else if (tooMuch) action = `Not enough ${from.symbol}`
  else if (busy) action = 'Confirm in wallet…'
  else if (!q) action = 'Getting best price…'
  else action = buying ? `Buy ${getText} ${target.symbol}` : `Sell for ${getText} ${to.symbol}`

  const quickPicks = buying
    ? (PRESETS[quoteMint] ?? []).map((p) => ({ label: p.label, onClick: () => setText(p.value) }))
    : [25, 50, 75, 100].map((p) => ({ label: p === 100 ? 'Max' : `${p}%`, onClick: () => setShare(p) }))

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/55 p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="w-full max-w-[440px] max-h-[calc(100dvh-32px)] overflow-y-auto overflow-x-hidden rounded-[16px] border border-hair bg-surface p-5 grid grid-cols-1 gap-4 shadow-2xl">
        <header className="flex items-center gap-3">
          <AssetIcon src={target.image} name={target.symbol} size={36} />
          <div className="min-w-0">
            <h3 id={titleId} className="text-[16px] font-semibold">
              {buying ? 'Buy' : 'Sell'} {target.symbol}
            </h3>
            <div className={cx(muted, small)}>Issued by {target.issuer} · on Solana</div>
          </div>
          <button type="button" className={cx(btn('ghost', 'sm'), 'ml-auto')} onClick={onClose} disabled={busy} aria-label="Close">
            ✕
          </button>
        </header>

        {!authenticated || !owner ? (
          <div data-note className={note()}>
            {authenticated ? 'Your Tape wallet is still being created. Try again in a moment.' : 'Sign in to trade with your Tape wallet.'}
            {!authenticated && (
              <button type="button" className={cx(linkish, 'ml-2')} onClick={connect}>
                Sign in
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <Segmented<Side>
                label="Side"
                value={side}
                onChange={switchSide}
                options={[
                  { value: 'buy', label: 'Buy' },
                  { value: 'sell', label: 'Sell' },
                ]}
              />
              {headlineRate && <span className="text-[13px] font-semibold tabular-nums text-accent-text">{headlineRate}</span>}
            </div>

            <div className="grid grid-cols-1 gap-1 relative min-w-0">
              <Box
                label={buying ? 'You pay' : 'You sell'}
                right={
                  <span>
                    Balance: {fromBalText}
                  </span>
                }
                foot={payUsd != null && payUsd > 0 ? `≈ ${usdPrice(payUsd)}` : ' '}
              >
                <input
                  ref={amountRef}
                  className="w-0 min-w-0 flex-1 bg-transparent border-0 p-0 text-[26px] font-semibold tabular-nums text-fg placeholder:text-fg-3 focus:outline-none"
                  inputMode="decimal"
                  placeholder="0"
                  value={amount}
                  disabled={busy}
                  onChange={(e) => {
                    setAmount(e.target.value.replace(/[^\d.]/g, ''))
                    if (status.kind !== 'signing') setStatus({ kind: 'idle' })
                  }}
                  aria-label={buying ? `Amount of ${from.symbol} to pay` : `Amount of ${target.symbol} to sell`}
                />
                {buying ? (
                  <TokenChip symbol={quoteAsset.symbol} pick={{
                      value: quoteMint,
                      options: quoteAssets,
                      onChange: (v) => {
                        setQuoteMint(v)
                        setText('')
                      },
                    }} disabled={busy} />
                ) : (
                  <TokenChip symbol={target.symbol} image={target.image} />
                )}
              </Box>

              <button
                type="button"
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[1] grid place-items-center w-9 h-9 rounded-full border-4 border-surface bg-surface-3 text-fg-2 cursor-pointer hover:text-fg disabled:cursor-default"
                onClick={() => switchSide(buying ? 'sell' : 'buy')}
                disabled={busy}
                aria-label={buying ? 'Switch to sell' : 'Switch to buy'}
                title={buying ? 'Switch to sell' : 'Switch to buy'}
              >
                ↓
              </button>

              <Box label="You get" foot={q?.outUsd != null ? `≈ ${usdPrice(q.outUsd)}` : ' '}>
                <span className={cx('min-w-0 flex-1 truncate text-[26px] font-semibold tabular-nums', getText === '0' && 'text-fg-3')}>{getText}</span>
                {buying ? (
                  <TokenChip symbol={target.symbol} image={target.image} />
                ) : (
                  <TokenChip symbol={quoteAsset.symbol} pick={{ value: quoteMint, options: quoteAssets, onChange: setQuoteMint }} disabled={busy} />
                )}
              </Box>
            </div>

            <div className="flex flex-wrap gap-[6px]">
              {quickPicks.map((p) => (
                <button key={p.label} type="button" className={cx(miniBtn, 'h-7 px-3 text-[12px]')} onClick={p.onClick} disabled={busy || (!buying && from.balance === 0n)}>
                  {p.label}
                </button>
              ))}
            </div>

            {!buying && !tokenBal.isPending && !tokenBal.data?.amount && (
              <div data-note className={note()}>You don’t hold any {target.symbol} in your Tape wallet yet. Buy some first.</div>
            )}
            {quoteAssets.length === 1 && (
              <p className={cx(muted, small)}>
                {target.issuer} tokens trade against {quoteAsset.symbol} only.
              </p>
            )}
            {lowSol && (
              <div data-note className={note()}>
                Your Tape wallet has under 0.003 SOL. Add a little SOL to {shortAddr(owner)} to pay network fees.
              </div>
            )}

            {units && !tooMuch && quote.isError && <ErrorNote error={quote.error} what="A price" onRetry={() => quote.refetch()} />}
            {units && !tooMuch && !quote.isError && !q && <div className={skelBlock('sm')} />}
            {q && (
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-[6px] text-[13px] [&_dd]:text-right [&_dd]:tabular-nums [&_dt]:text-fg-2">
                {liveRate && (
                  <>
                    <dt>Rate</dt>
                    <dd className="font-semibold">{liveRate}</dd>
                  </>
                )}
                <dt>You get at least</dt>
                <dd>
                  {shortUnits(scaleUp(q.minOutAmount, outScale), q.outputToken.decimals)} {to.symbol}
                </dd>
                <dt>Fees</dt>
                <dd>
                  {q.feeBps / 100}% Jupiter · {q.gasless ? 'no network fee' : `${shortUnits(String(q.networkFeeLamports), 9)} SOL network`}
                </dd>
                <dt>Route</dt>
                <dd>{q.route === 'Market maker' ? 'Market maker (price held)' : q.route} via Jupiter</dd>
              </dl>
            )}

            {status.kind === 'done' && (
              <div data-note className={note()} role="status">
                <b>Swap sent.</b>{' '}
                <a className={linkish} href={solscanTx(status.signature)} target="_blank" rel="noreferrer">
                  View on Solscan
                </a>
              </div>
            )}
            {status.kind === 'error' && (
              <div data-note className={note('error')} role="alert">
                {status.message}
              </div>
            )}

            <button type="button" className={cx(btn('solid'), 'h-11 text-[15px]')} disabled={!q || tooMuch || busy || !wallet} onClick={submit}>
              {action}
            </button>
            <p className={cx(muted, small, 'text-center')}>From your Tape wallet {shortAddr(owner)} · prices refresh every 15s</p>
          </>
        )}
      </div>
    </div>
  )
}
