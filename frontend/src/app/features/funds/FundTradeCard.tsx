import { useSigners } from '@privy-io/react-auth'
import { useSignTransaction, useWallets } from '@privy-io/react-auth/solana'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { SideSwitch, type TradeSide } from '../../components/ui/bits'
import { cx, muted, panel, small } from '../../components/ui/styles'
import { useWalletBalance } from '../../hooks/queries'
import { useConnect } from '../../hooks/useConnect'
import { useTapeWallet } from '../../hooks/useTapeWallet'
import { usdPrice } from '../../lib/format'
import { base64ToBytes, bytesToBase64, fromUnits, toUnits, USDC_MINT } from '../../lib/solana'
import { executeFundOrder, FAIR_LOSS, quoteFundTrade, setAutoRebalance, useFundPosition, useFundSigner, type FundOrder, type FundQuote, type TradeRequest } from './trade'
import { refreshPortfolio } from '../portfolio/api'

const SELL_SHARES = [
  { label: '25%', fraction: 0.25 },
  { label: '50%', fraction: 0.5 },
  { label: 'All', fraction: 1 },
] as const

type Phase =
  | { kind: 'idle' }
  | { kind: 'quoting' }
  | { kind: 'review'; quote: FundQuote; req: TradeRequest; at: number }
  | { kind: 'sending'; step: string }
  | { kind: 'done'; order: FundOrder }
  | { kind: 'error'; message: string }

/** A quote this young is signed as is; older ones are priced again (market-maker quotes expire). */
const FRESH_MS = 20_000

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong')

/** Privy refuses to add a signer the wallet already has (one signer serves every fund): that's fine. */
const alreadyAdded = (err: unknown) => err instanceof Error && /duplicate signer/i.test(err.message)

/** Small costs in cents: a fraction of a cent reads as "< $0.01", not eight decimals. */
const cents = (v: number) => (v <= 0 ? '$0.00' : v < 0.01 ? '< $0.01' : `$${v.toFixed(2)}`)

/**
 * Buy or sell a whole fund from the Tape wallet: one swap per stock, priced together, approved in
 * one go. On a first buy the user can let Tape rebalance the fund for them: that adds Tape's signer
 * to their wallet, which the server then uses only for this fund's weekday rebalance.
 */
export function FundTradeCard({ slug, listed, minWeight }: { slug: string; listed: boolean; minWeight: number }) {
  const { authenticated, connect } = useConnect()
  const tape = useTapeWallet()
  const owner = tape?.address ?? null
  const { wallets } = useWallets()
  const wallet = wallets.find((w) => w.address === owner)
  const { signTransaction } = useSignTransaction()
  const { addSigners } = useSigners()
  const qc = useQueryClient()

  const position = useFundPosition(slug, authenticated && !!owner)
  const signer = useFundSigner(authenticated)
  const usdc = useWalletBalance(owner, USDC_MINT)

  const [side, setSide] = useState<TradeSide>('buy')
  const [text, setText] = useState('')
  const [share, setShare] = useState<number>(1)
  const [auto, setAuto] = useState(true)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [repricing, setRepricing] = useState(false)

  const held = position.data?.valueUsd ?? 0
  const amount = toUnits(text, 6)
  const balance = usdc.data?.amount ?? 0n
  const tooMuch = side === 'buy' && amount !== null && amount > balance
  const canAuto = !!signer.data?.signerId && !position.data?.autoRebalance
  // Below this every stock can't get its $1 minimum, so the smallest ones are skipped.
  const fullFundFrom = minWeight > 0 ? Math.ceil(1 / minWeight) : 0
  const busy = phase.kind === 'quoting' || phase.kind === 'sending'

  const request = (): TradeRequest | null =>
    side === 'buy' ? (amount && amount > 0n ? { side: 'buy', amount: amount.toString() } : null) : held > 0 ? { side: 'sell', fraction: share } : null

  async function review() {
    const req = request()
    if (!req) return
    setPhase({ kind: 'quoting' })
    try {
      setPhase({ kind: 'review', quote: await quoteFundTrade(slug, req), req, at: Date.now() })
    } catch (err) {
      setPhase({ kind: 'error', message: errorText(err) })
    }
  }

  /** The user's answer to stocks left out for their price: trade without them, or accept the worse price. */
  async function choose(acceptWorse: boolean) {
    if (phase.kind !== 'review' || !!phase.req.acceptWorse === acceptWorse) return
    const req = { ...phase.req, acceptWorse }
    setRepricing(true)
    try {
      setPhase({ kind: 'review', quote: await quoteFundTrade(slug, req), req, at: Date.now() })
    } catch (err) {
      setPhase({ kind: 'error', message: errorText(err) })
    } finally {
      setRepricing(false)
    }
  }

  async function confirm(shown: FundQuote, req: TradeRequest, at: number) {
    if (!wallet || !owner) return setPhase({ kind: 'error', message: 'Your Tape wallet is still loading. Try again in a moment.' })
    try {
      if (req.side === 'buy' && auto && canAuto) {
        setPhase({ kind: 'sending', step: 'Allowing Tape to rebalance this fund…' })
        await addSigners({ address: owner, signers: [{ signerId: signer.data!.signerId! }] }).catch((err) => {
          if (!alreadyAdded(err)) throw err
        })
        await setAutoRebalance(slug, true)
      }

      let fresh = shown
      if (Date.now() - at > FRESH_MS) {
        setPhase({ kind: 'sending', step: 'Getting fresh prices…' })
        fresh = await quoteFundTrade(slug, req)
        // Prices moved against the user: show the new numbers instead of signing them unseen.
        if (fresh.order.summary.outUsd < shown.order.summary.outUsd * 0.99) {
          setPhase({ kind: 'review', quote: fresh, req, at: Date.now() })
          return
        }
      }

      setPhase({ kind: 'sending', step: `Approve ${fresh.transactions.length} swaps…` })
      const signed = await signTransaction(
        ...fresh.transactions.map((t) => ({
          transaction: base64ToBytes(t.transaction),
          wallet,
          chain: 'solana:mainnet' as const,
          options: { uiOptions: { showWalletUIs: false } },
        })),
      )

      setPhase({ kind: 'sending', step: `Sending ${fresh.transactions.length} swaps…` })
      const { order } = await executeFundOrder(
        fresh.order.id,
        fresh.transactions.map((t, i) => ({ requestId: t.requestId, signedTransaction: bytesToBase64(signed[i]!.signedTransaction) })),
      )
      setPhase({ kind: 'done', order })
      setText('')
      qc.invalidateQueries({ queryKey: ['funds', slug, 'position'] })
      qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
      refreshPortfolio(qc)
    } catch (err) {
      setPhase({ kind: 'error', message: errorText(err) })
    }
  }

  async function toggleAuto(on: boolean) {
    if (!owner) return
    try {
      if (on) await addSigners({ address: owner, signers: [{ signerId: signer.data!.signerId! }] }).catch((err) => {
        if (!alreadyAdded(err)) throw err
      })
      await setAutoRebalance(slug, on)
      qc.invalidateQueries({ queryKey: ['funds', slug, 'position'] })
    } catch (err) {
      setPhase({ kind: 'error', message: errorText(err) })
    }
  }

  const reset = () => setPhase({ kind: 'idle' })

  return (
    <aside className={cx(panel, 'flex flex-col gap-5')} aria-label="Buy or sell">
      <SideSwitch value={side} onChange={(s) => (setSide(s), reset())} />

      {authenticated && position.data && held > 0 && (
        <div className="grid gap-1 text-[13px]">
          <div className="flex items-baseline justify-between">
            <span className="text-fg-3">Your position</span>
            <span className="text-[15px] font-semibold tabular-nums">{usdPrice(held)}</span>
          </div>
          {signer.data?.signerId && (
            <label className="flex items-center justify-between gap-3 text-fg-2">
              <span>Auto-rebalance</span>
              <input type="checkbox" checked={position.data.autoRebalance} onChange={(e) => toggleAuto(e.target.checked)} disabled={busy} />
            </label>
          )}
        </div>
      )}

      {phase.kind === 'review' ? (
        <Review
          quote={phase.quote}
          side={phase.req.side}
          acceptWorse={!!phase.req.acceptWorse}
          repricing={repricing}
          onChoose={choose}
          auto={phase.req.side === 'buy' && canAuto ? auto : null}
          onAuto={setAuto}
          onConfirm={() => confirm(phase.quote, phase.req, phase.at)}
          onBack={reset}
        />
      ) : phase.kind === 'done' ? (
        <Result order={phase.order} onDone={reset} />
      ) : (
        <>
          {side === 'buy' ? (
            <label className="grid gap-2">
              <span className="flex justify-between text-[13px] text-fg-3">
                <span>Amount</span>
                {owner && (
                  <button type="button" className="p-0 border-0 bg-transparent text-[12px] text-fg-2 cursor-pointer hover:text-fg" onClick={() => setText(fromUnits(balance, 6))}>
                    {fromUnits(balance, 6)} USDC
                  </button>
                )}
              </span>
              <span className="flex items-center h-12 px-4 rounded-[12px] border border-hair bg-surface focus-within:border-hair-strong">
                <input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={text}
                  onChange={(e) => (setText(e.target.value.replace(/[^0-9.]/g, '')), reset())}
                  className="flex-1 min-w-0 border-0 bg-transparent p-0 text-[20px] font-medium tabular-nums text-fg outline-none placeholder:text-fg-3"
                />
                <span className="text-[14px] font-medium text-fg-2">USDC</span>
              </span>
              {fullFundFrom > 0 && <span className={cx(muted, small)}>Every stock from ${fullFundFrom}; below that the smallest are skipped.</span>}
            </label>
          ) : (
            <div className="grid gap-2">
              <span className="text-[13px] text-fg-3">Sell</span>
              <div className="grid grid-cols-3 gap-2">
                {SELL_SHARES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => (setShare(s.fraction), reset())}
                    className={cx('h-10 rounded-[10px] border-0 text-[14px] font-medium cursor-pointer', share === s.fraction ? 'bg-surface-3 text-fg' : 'bg-surface-2 text-fg-3 hover:text-fg')}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              {held > 0 && <span className={cx(muted, small)}>About {usdPrice(held * share)} of your {usdPrice(held)}</span>}
            </div>
          )}

          {phase.kind === 'error' && <p className="m-0 text-[13px] text-bad-text">{phase.message}</p>}
          {phase.kind === 'sending' && <p className="m-0 text-[13px] text-fg-2">{phase.step}</p>}

          <button
            type="button"
            disabled={authenticated && (busy || !request() || tooMuch || (side === 'buy' && !listed))}
            onClick={authenticated ? review : connect}
            className="w-full h-12 rounded-[10px] border-0 bg-tape-ink text-[15px] font-semibold text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {!authenticated
              ? 'Sign in to trade'
              : side === 'buy' && !listed
                ? 'Not open for buying today'
                : tooMuch
                  ? 'Not enough USDC'
                  : side === 'sell' && held <= 0
                    ? 'Nothing to sell'
                    : phase.kind === 'quoting'
                      ? 'Pricing every stock…'
                      : busy
                        ? 'Working…'
                        : 'Review'}
          </button>
        </>
      )}
    </aside>
  )
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[13px]">
      <span className="text-fg-3" title={hint}>
        {label}
      </span>
      <span className="tabular-nums font-medium">{value}</span>
    </div>
  )
}

/** Why a stock is left out, in a few words. */
const whyOut = (reason: string | null) => {
  const r = reason ?? ''
  if (/market hours|market is closed/i.test(r)) return 'US market closed'
  if (/minimum size/i.test(r)) return 'under the $1 minimum'
  if (/worse than fair/i.test(r)) return 'price too far off'
  return 'can’t trade now'
}

function Review({
  quote,
  side,
  acceptWorse,
  repricing,
  onChoose,
  auto,
  onAuto,
  onConfirm,
  onBack,
}: {
  quote: FundQuote
  side: 'buy' | 'sell'
  acceptWorse: boolean
  repricing: boolean
  onChoose: (acceptWorse: boolean) => void
  auto: boolean | null
  onAuto: (v: boolean) => void
  onConfirm: () => void
  onBack: () => void
}) {
  const s = quote.order.summary
  const verb = side === 'buy' ? 'Buy' : 'Sell'
  // Left out for their price, but the user may take them: still out (not accepted), or in at a worse price (accepted).
  const priced = acceptWorse
    ? quote.order.legs.filter((l) => l.status === 'quoted' && (l.loss ?? 0) > FAIR_LOSS).map((l) => ({ ticker: l.ticker, loss: l.loss }))
    : s.blocked.filter((b) => b.overridable).map((b) => ({ ticker: b.ticker, loss: b.loss }))
  // Out whatever the user says: no quote at all (market closed), or a price too far off to send.
  const stuck = s.blocked.filter((b) => !b.overridable)
  const fair = acceptWorse ? s.swaps - priced.length : s.swaps
  const all = fair + priced.length
  const names = priced.map((p) => p.ticker).join(', ')
  const option = (on: boolean, label: string, detail: string, onPress: () => void) => (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={repricing}
      onClick={onPress}
      className={cx(
        'grid gap-[2px] text-left px-3 py-2 rounded-[10px] border cursor-pointer disabled:cursor-wait',
        on ? 'border-hair-strong bg-surface-2' : 'border-hair bg-transparent hover:bg-surface-2',
      )}
    >
      <span className="text-[14px] font-medium">{label}</span>
      <span className={cx(muted, small)}>{detail}</span>
    </button>
  )

  return (
    <div className="grid gap-3">
      <Row label={side === 'buy' ? 'You pay' : 'You sell'} value={usdPrice(s.inUsd)} />
      <Row label={side === 'buy' ? 'Stocks you get' : 'USDC you get'} value={usdPrice(s.outUsd)} />
      <Row label="Fees and spread" value={cents(s.costUsd)} hint="Jupiter's fee and the market makers' spread" />
      {s.depositUsd > 0 && <Row label="Token-account deposits" value={cents(s.depositUsd)} hint="One per new stock. You get it back when you sell all of that stock." />}
      <Row label="Swaps" value={String(s.swaps)} />

      {(priced.length > 0 || stuck.length > 0) && (
        <div className="grid gap-1 p-3 rounded-[10px] bg-surface-2 text-[13px]" role="note">
          {priced.length > 0 && (
            <span>
              <b>No fair price right now:</b> {priced.map((p) => `${p.ticker}${p.loss != null ? ` (${(p.loss * 100).toFixed(1)}% worse)` : ''}`).join(', ')}.
            </span>
          )}
          {stuck.length > 0 && (
            <span>
              <b>Can’t trade now:</b> {stuck.map((b) => `${b.ticker} (${whyOut(b.reason)})`).join(', ')}. {side === 'buy' ? 'Their share stays in USDC.' : 'They stay in your wallet.'}
            </span>
          )}
        </div>
      )}

      {priced.length > 0 && (
        <div className="grid gap-2" role="radiogroup" aria-label="What to do with them">
          {option(!acceptWorse, `${verb} these ${fair}`, `Leave out ${names} for now.`, () => onChoose(false))}
          {option(acceptWorse, `${verb} all ${all}`, `Accept the worse price on ${names}.`, () => onChoose(true))}
          {option(false, 'Go back', 'Change the amount, or wait for better prices.', onBack)}
        </div>
      )}

      {auto !== null && (
        <label className="flex items-start gap-2 text-[13px] text-fg-2">
          <input type="checkbox" className="mt-[3px]" checked={auto} onChange={(e) => onAuto(e.target.checked)} />
          <span>Rebalance automatically. Tape may sign this fund's rebalance trades from your wallet on weekdays after the US open. You can turn it off any time.</span>
        </label>
      )}
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button
          type="button"
          onClick={onBack}
          disabled={repricing}
          className="h-12 px-4 rounded-[10px] border border-hair bg-transparent text-[14px] font-medium text-fg-2 cursor-pointer hover:text-fg"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={repricing}
          className="h-12 rounded-[10px] border-0 bg-tape-ink text-[15px] font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-40 disabled:cursor-wait"
        >
          {repricing ? 'Pricing…' : priced.length > 0 ? (acceptWorse ? `${verb} all ${all} stocks` : `${verb} ${fair} stocks`) : side === 'buy' ? 'Buy fund' : 'Sell'}
        </button>
      </div>
    </div>
  )
}

function Result({ order, onDone }: { order: FundOrder; onDone: () => void }) {
  const done = order.legs.filter((l) => l.status === 'done')
  const failed = order.legs.filter((l) => l.status === 'failed')
  const got = done.reduce((s, l) => s + (l.outUsd ?? 0), 0)
  return (
    <div className="grid gap-3" role="status">
      <p className="m-0 text-[15px] font-semibold">
        {order.status === 'done' ? 'Done' : order.status === 'partial' ? 'Partly done' : 'Nothing went through'}: {done.length} of {order.legs.length} swaps
      </p>
      {done.length > 0 && <Row label={order.kind === 'sell' ? 'USDC received' : 'Stocks bought'} value={usdPrice(got)} />}
      {failed.length > 0 && <p className={cx(muted, small, 'm-0')}>Didn't go through: {failed.map((l) => l.ticker).join(', ')}. Their USDC stayed in your wallet.</p>}
      <button type="button" onClick={onDone} className="h-11 rounded-[10px] border border-hair bg-transparent text-[14px] font-medium cursor-pointer hover:bg-surface-2">
        OK
      </button>
    </div>
  )
}
