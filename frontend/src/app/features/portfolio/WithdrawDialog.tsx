import { usePrivy } from '@privy-io/react-auth'
import { useSignAndSendTransaction, useWallets } from '@privy-io/react-auth/solana'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { cx, linkish, muted, note, small } from '../../components/ui/styles'
import { useWalletBalance } from '../../hooks/queries'
import { useTapeWallet } from '../../hooks/useTapeWallet'
import { shortAddr } from '../../lib/format'
import { fromUnits, shortUnits, signatureToString, solscanTx, toUnits, USDC_MINT } from '../../lib/solana'
import { buildWithdrawTx, checkSolanaAddress } from '../../lib/withdraw'
import { refreshPortfolio } from './api'

/** Only USDC leaves through Tape: the Tape wallet is a Privy wallet whose key the user can export for anything else. */
const USDC = { mint: USDC_MINT, symbol: 'USDC' }

type Dest = 'mine' | 'external'
type Step = { kind: 'form' } | { kind: 'review' } | { kind: 'sending' } | { kind: 'done'; signature: string; text: string; to: string } | { kind: 'error'; message: string }

function sendError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/reject|denied|cancel|closed|exited/i.test(msg)) return 'You cancelled the withdrawal.'
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance to cover the withdrawal and network fees.'
  if (/blockhash/i.test(msg)) return 'The transaction expired before it was sent. Try again.'
  return msg || 'The withdrawal failed.'
}

/**
 * Move USDC out of the Tape wallet to a Solana address: the wallet on the user's Privy account or
 * any other address they type, checked as a Solana address. A review step shows exactly what will
 * be sent before the wallet signs.
 */
export function WithdrawDialog({ demo, onClose }: { demo?: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const { user } = usePrivy()
  const tape = useTapeWallet()
  const owner = tape?.address ?? null
  const { wallets } = useWallets()
  const wallet = wallets.find((w) => w.address === owner)
  const { signAndSendTransaction } = useSignAndSendTransaction()

  // The user's own Solana wallets linked to their account (not the Tape wallet itself).
  const mine = useMemo(
    () =>
      (user?.linkedAccounts ?? []).flatMap((a) =>
        a.type === 'wallet' && a.chainType === 'solana' && a.walletClientType !== 'privy' && a.walletClientType !== 'privy-v2' && a.address !== owner ? [a.address] : [],
      ),
    [user, owner],
  )

  const [amount, setAmount] = useState('')
  const [dest, setDest] = useState<Dest>(mine.length ? 'mine' : 'external')
  const [minePick, setMinePick] = useState(mine[0] ?? '')
  const [typed, setTyped] = useState('')
  const [step, setStep] = useState<Step>({ kind: 'form' })
  const busy = step.kind === 'sending'

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose, busy])

  const asset = USDC
  const bal = useWalletBalance(owner, USDC_MINT)
  const decimals = 6
  const canSend = bal.data?.amount ?? 0n
  const shownBal = owner ? shortUnits(canSend, decimals) : null

  const raw = toUnits(amount, decimals)
  const tooMuch = raw != null && raw > canSend

  const to = dest === 'mine' ? minePick : typed.trim()
  const check = checkSolanaAddress(to, owner)
  const ready = !!raw && raw > 0n && !tooMuch && check.ok && !!wallet && !demo

  const setShare = (pct: bigint) => {
    const v = (canSend * pct) / 100n
    setAmount(v > 0n ? fromUnits(v, decimals) : '')
  }

  async function send() {
    if (!ready || !owner || !wallet || !raw) return
    const text = `${amount} ${asset.symbol}`
    setStep({ kind: 'sending' })
    try {
      const tx = await buildWithdrawTx({ owner, to, mint: asset.mint, amount: raw, decimals })
      const { signature } = await signAndSendTransaction({ transaction: tx, wallet, chain: 'solana:mainnet' })
      setStep({ kind: 'done', signature: signatureToString(signature), text, to })
      qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
      refreshPortfolio(qc)
    } catch (err) {
      setStep({ kind: 'error', message: sendError(err) })
    }
  }

  let action = 'Review withdrawal'
  if (demo) action = 'Not available in the demo'
  else if (!raw) action = 'Enter an amount'
  else if (tooMuch) action = `Not enough ${asset.symbol}`
  else if (!to) action = dest === 'mine' ? 'Pick a wallet' : 'Enter a Solana address'
  else if (!check.ok) action = 'Check the address'

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4 animate-fade" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Withdraw" className="w-full max-w-[460px] max-h-[calc(100dvh-32px)] overflow-y-auto grid gap-4 rounded-[16px] border border-hair bg-surface p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="m-0 text-[16px] font-semibold">{step.kind === 'review' || step.kind === 'sending' ? 'Review withdrawal' : 'Withdraw'}</h3>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="grid place-items-center w-8 h-8 rounded-full border-0 bg-surface-2 text-fg-2 cursor-pointer hover:text-fg disabled:opacity-40">
            ✕
          </button>
        </div>

        {step.kind === 'done' ? (
          <div className="grid gap-4" role="status">
            <div className="grid gap-3 rounded-[12px] bg-surface-2 p-4">
              <span className="flex items-center gap-2 text-[13px] font-medium text-good-text">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
                Withdrawal sent
              </span>
              <span className="text-[26px] leading-none font-semibold tracking-[-0.02em] tabular-nums">−{step.text}</span>
              <span className={cx(muted, small)}>To {shortAddr(step.to, 6, 6)}</span>
            </div>
            <a className={linkish} href={solscanTx(step.signature)} target="_blank" rel="noreferrer">
              View on Solscan ↗
            </a>
            <button type="button" className="w-full h-12 rounded-[10px] border-0 bg-tape-ink text-[15px] font-semibold text-white cursor-pointer hover:opacity-90" onClick={onClose}>
              Done
            </button>
          </div>
        ) : step.kind === 'review' || step.kind === 'sending' ? (
          <div className="grid gap-4">
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-[12px] border border-hair p-4 text-[14px] [&_dd]:m-0 [&_dd]:text-right [&_dt]:text-fg-3">
              <dt>Amount</dt>
              <dd className="font-semibold tabular-nums">
                {amount} USDC
              </dd>
              <dt>From</dt>
              <dd>Tape wallet {owner && shortAddr(owner, 4, 4)}</dd>
              <dt>To</dt>
              <dd className="font-mono text-[13px] break-all">{to}</dd>
              <dt>Network</dt>
              <dd>Solana</dd>
            </dl>
            <p className={cx(muted, small, 'm-0')}>Transfers on Solana can’t be reversed. If the address has no account for this token yet, a small SOL deposit opens one.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => setStep({ kind: 'form' })} className="h-12 rounded-[10px] border border-hair bg-surface text-[15px] font-semibold text-fg cursor-pointer hover:bg-surface-2 disabled:opacity-40">
                Back
              </button>
              <button type="button" disabled={busy} onClick={send} className="h-12 rounded-[10px] border-0 bg-tape-ink text-[15px] font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60">
                {busy ? 'Confirm in wallet…' : 'Confirm withdrawal'}
              </button>
            </div>
          </div>
        ) : (
          <>

            <Field
              label="Amount"
              right={
                shownBal != null && (
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    {shownBal} USDC
                    <button type="button" className="p-0 border-0 bg-transparent text-[12px] font-semibold text-fg-2 cursor-pointer hover:text-fg" onClick={() => setShare(50n)}>
                      50%
                    </button>
                    <button type="button" className="p-0 border-0 bg-transparent text-[12px] font-semibold text-fg-2 cursor-pointer hover:text-fg" onClick={() => setShare(100n)}>
                      Max
                    </button>
                  </span>
                )
              }
            >
              <span className="flex items-center h-12 px-4 rounded-[12px] border border-hair bg-surface focus-within:border-hair-strong">
                <input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                  className="flex-1 min-w-0 border-0 bg-transparent p-0 text-[20px] font-medium tabular-nums text-fg outline-none placeholder:text-fg-3"
                  aria-label="Amount"
                />
                <span className="text-[14px] font-medium text-fg-2">USDC</span>
              </span>
            </Field>

            <Field label="Withdraw to">
              <div className="grid gap-2" role="radiogroup" aria-label="Withdraw to">
                <DestOption on={dest === 'mine'} onClick={() => setDest('mine')} title="My wallet" sub={mine.length ? 'The Solana wallet on your Privy account' : 'No Solana wallet on your Privy account'}>
                  {mine.length === 0 ? null : mine.length === 1 ? (
                    <span className="font-mono text-[13px] text-fg-2 break-all">{mine[0]}</span>
                  ) : (
                    <div className="grid gap-1">
                      {mine.map((m) => (
                        <label key={m} className="flex items-center gap-2 text-[13px] font-mono text-fg-2 cursor-pointer">
                          <input type="radio" name="mine" checked={minePick === m} onChange={() => setMinePick(m)} />
                          {shortAddr(m, 6, 6)}
                        </label>
                      ))}
                    </div>
                  )}
                </DestOption>
                <DestOption on={dest === 'external'} onClick={() => setDest('external')} title="Another external wallet" sub="Any Solana address">
                  <input
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder="Paste a Solana address"
                    spellCheck={false}
                    autoComplete="off"
                    autoFocus
                    className={cx(
                      'w-full h-11 px-3 rounded-[10px] border bg-surface font-mono text-[13px] text-fg outline-none placeholder:font-sans placeholder:text-fg-3',
                      typed && !check.ok ? 'border-bad-text' : typed && check.ok ? 'border-good-text' : 'border-hair focus:border-hair-strong',
                    )}
                    aria-label="Solana wallet address"
                    aria-invalid={!!typed && !check.ok}
                  />
                  <span className={cx('min-h-[16px] text-[12px]', check.ok ? 'text-good-text' : 'text-bad-text')}>{typed ? (check.ok ? 'Valid Solana address' : check.reason) : ''}</span>
                </DestOption>
              </div>
            </Field>

            {step.kind === 'error' && (
              <div data-note className={note('error')} role="alert">
                {step.message}
              </div>
            )}

            <button
              type="button"
              disabled={!ready}
              onClick={() => setStep({ kind: 'review' })}
              className={cx('w-full h-12 rounded-[10px] border-0 text-[15px] font-semibold', ready ? 'bg-tape-ink text-white cursor-pointer hover:opacity-90' : 'bg-surface-2 text-fg-3 cursor-not-allowed')}
            >
              {action}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function Field({ label, right, children }: { label: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2 text-[13px] text-fg-3">
        <span>{label}</span>
        {right}
      </div>
      {children}
    </div>
  )
}

function DestOption({ on, onClick, title, sub, children }: { on: boolean; onClick: () => void; title: string; sub: string; children?: ReactNode }) {
  return (
    <div className={cx('grid rounded-[12px] border transition-colors', on ? 'border-fg bg-surface' : 'border-hair bg-surface hover:bg-surface-2')}>
      <button type="button" role="radio" aria-checked={on} onClick={onClick} className="flex items-center gap-3 w-full p-3 border-0 bg-transparent text-left cursor-pointer">
        <span className={cx('grid place-items-center w-[18px] h-[18px] rounded-full border-2 shrink-0', on ? 'border-fg' : 'border-hair-strong')} aria-hidden="true">
          {on && <span className="w-2 h-2 rounded-full bg-fg" />}
        </span>
        <span className="grid">
          <span className="text-[14px] font-semibold text-fg">{title}</span>
          <span className="text-[12px] text-fg-3">{sub}</span>
        </span>
      </button>
      {on && children && <div className="grid gap-[6px] px-3 pb-3 pl-[42px] animate-fade">{children}</div>}
    </div>
  )
}
