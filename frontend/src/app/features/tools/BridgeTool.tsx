import { useSignAndSendTransaction, useWallets } from '@privy-io/react-auth/solana'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { btn, CARET, cx, field, linkish, muted, note, panel, select, skelBlock, small } from '../../components/ui/styles'
import { useBridgeQuote, useBridgeStatus, useWalletBalance, type BridgeChain } from '../../hooks/queries'
import { useTapeWallet } from '../../hooks/useTapeWallet'
import { checkSolanaAddress } from '../../lib/withdraw'
import { shortAddr, usdPrice } from '../../lib/format'
import { base64ToBytes, fromUnits, LIFI_SOL, shortUnits, signatureToString, solscanTx, spendable, stillGood, toUnits, USDC_MINT, USDT_MINT } from '../../lib/solana'

/** What can leave the Tape wallet. SOL uses LI.FI's native-SOL address. */
const FROM = [
  { mint: USDC_MINT, symbol: 'USDC', decimals: 6 },
  { mint: USDT_MINT, symbol: 'USDT', decimals: 6 },
  { mint: LIFI_SOL, symbol: 'SOL', decimals: 9 },
] as const

const NATIVE = '0x0000000000000000000000000000000000000000'

interface Chain {
  id: BridgeChain
  name: string
  /** What can be received there: token address (LI.FI's) and symbol. */
  receive: { token: string; symbol: string }[]
}

/** EVM destinations: USDC or the chain's native coin. */
const evm = (id: BridgeChain, name: string, native: string, usdc: string): Chain => ({ id, name, receive: [{ token: usdc, symbol: 'USDC' }, { token: NATIVE, symbol: native }] })

/** Destination chains, by LI.FI key. On Solana it is a swap to another token, sent to any Solana address. */
const CHAINS: Chain[] = [
  { id: 'SOL', name: 'Solana', receive: FROM.map((t) => ({ token: t.mint, symbol: t.symbol })) },
  evm('BAS', 'Base', 'ETH', '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'),
  evm('ETH', 'Ethereum', 'ETH', '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'),
  evm('ARB', 'Arbitrum', 'ETH', '0xaf88d065e77c8cC2239327C5EDb3A432268e5831'),
  evm('OPT', 'Optimism', 'ETH', '0x0b2C639c533813f4Aa9D7837cAf62653d097Ff85'),
  evm('POL', 'Polygon', 'POL', '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359'),
  evm('BSC', 'BNB Chain', 'BNB', '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d'),
]

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/

/** What can be received on `chain` when sending `fromMint`: on Solana, any of the three but the one sent. */
const receivable = (chain: Chain, fromMint: string) => (chain.id === 'SOL' ? chain.receive.filter((r) => r.token !== fromMint) : chain.receive)

function sendError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/reject|denied|cancel|closed|exited/i.test(msg)) return 'You cancelled the transaction.'
  if (/blockhash/i.test(msg)) return 'The quote expired before it was sent. Try again.'
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance to cover the transfer and network fees.'
  return msg || 'The transfer failed.'
}

const duration = (s: number | null) => (s == null ? '—' : s < 90 ? `about ${Math.max(1, Math.round(s))}s` : `about ${Math.round(s / 60)} min`)

/** Tools page: send tokens from the Tape wallet on Solana to another chain, or swap them to another token on Solana, routed by LI.FI. */
export function BridgeTool() {
  const qc = useQueryClient()
  const tape = useTapeWallet()
  const owner = tape?.address ?? null
  const { wallets } = useWallets()
  const wallet = wallets.find((w) => w.address === owner)
  const { signAndSendTransaction } = useSignAndSendTransaction()

  const [fromMint, setFromMint] = useState<string>(USDC_MINT)
  const [chainId, setChainId] = useState<BridgeChain>('BAS')
  const [toPick, setToPick] = useState<string>('')
  const [amount, setAmount] = useState('')
  const [debounced, setDebounced] = useState('')
  const [toAddress, setToAddress] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<{ signature: string; chain: BridgeChain } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(amount), 450)
    return () => clearTimeout(t)
  }, [amount])

  const from = FROM.find((t) => t.mint === fromMint)!
  const chain = CHAINS.find((c) => c.id === chainId)!
  const options = receivable(chain, fromMint)
  // The picked token if it can be received here, else the first that can.
  const toToken = options.find((o) => o.token === toPick)?.token ?? options[0]!.token
  const bal = useWalletBalance(owner, fromMint)
  const balance = bal.data?.amount ?? 0n
  const units = toUnits(debounced, from.decimals)
  const canSpend = spendable(balance, fromMint === LIFI_SOL)
  const tooMuch = units != null && units > canSpend
  const needsFeeSol = tooMuch && units != null && units <= balance
  const solanaCheck = chainId === 'SOL' ? checkSolanaAddress(toAddress) : null
  const addressOk = solanaCheck ? solanaCheck.ok : EVM_ADDRESS.test(toAddress.trim())

  const quote = useBridgeQuote(
    owner && units && !tooMuch && addressOk
      ? {
          toChain: chainId,
          fromToken: fromMint,
          toToken,
          fromAmount: units.toString(),
          fromAddress: owner,
          toAddress: toAddress.trim(),
          slippage: 0.005,
        }
      : null,
    sending || !!sent,
  )
  const q = quote.data
  const status = useBridgeStatus(sent?.signature ?? null, sent?.chain ?? chainId)

  const reset = () => {
    setSent(null)
    setError(null)
  }

  const setMax = () => {
    const text = canSpend > 0n ? fromUnits(canSpend, from.decimals) : ''
    setAmount(text)
    setDebounced(text)
    reset()
  }

  async function send() {
    if (!wallet || !q) return
    const shown = q.toAmount
    setSending(true)
    setError(null)
    try {
      // A fresh quote right before signing, so its blockhash hasn't expired.
      const fresh = await quote.refetch()
      if (!fresh.data) throw fresh.error ?? new Error('Could not get a fresh quote')
      if (!stillGood(shown, fresh.data.toAmount)) {
        setError('The amount you would receive dropped by more than 1%. Check the new quote and send again.')
        return
      }
      const { signature } = await signAndSendTransaction({ transaction: base64ToBytes(fresh.data.transaction), wallet, chain: 'solana:mainnet' })
      setSent({ signature: signatureToString(signature), chain: chainId })
      setAmount('')
      setDebounced('')
      qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
    } catch (err) {
      setError(sendError(err))
    } finally {
      setSending(false)
    }
  }

  let action: string
  if (!units) action = `Enter how much ${from.symbol} to send`
  else if (needsFeeSol) action = 'Leave 0.01 SOL for network fees'
  else if (tooMuch) action = `Not enough ${from.symbol}`
  else if (!addressOk) action = `Enter a ${chain.name} address`
  else if (sending) action = 'Confirm in wallet…'
  else if (!q) action = 'Finding a route…'
  else action = `Send to ${chain.name}`

  const s = status.data
  const stage = !sent ? null : s?.status === 'DONE' ? 'done' : s?.status === 'FAILED' || s?.status === 'INVALID' ? 'failed' : 'pending'

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5 min-w-0 animate-fade" aria-label="Tools">
      <header className="grid gap-1 max-w-[640px]">
        <h2 className="text-[20px] font-semibold tracking-[-0.01em]">Cross-chain transfer</h2>
        <p className={cx(muted, 'm-0 text-[14px]')}>
          Move USDC, USDT or SOL from your Tape wallet to another Solana address (as a different token), or to Base, Ethereum, Arbitrum, Optimism,
          Polygon or BNB Chain. LI.FI finds the route; your wallet signs one Solana transaction.
        </p>
      </header>

      <div className={cx(panel, 'grid gap-4 max-w-[520px]')}>
        <label className="grid gap-2">
          <span className={cx(muted, small, 'flex justify-between')}>
            <span>You send (from {owner ? shortAddr(owner) : 'your Tape wallet'})</span>
            <span>
              Balance: {bal.isPending ? '…' : `${shortUnits(balance, from.decimals)} ${from.symbol}`}{' '}
              <button type="button" className={linkish} onClick={setMax} disabled={sending}>
                Max
              </button>
            </span>
          </span>
          <span className="flex gap-2">
            <input
              className={cx(field, 'flex-1 min-w-0 h-11 text-[18px] font-semibold tabular-nums')}
              inputMode="decimal"
              placeholder="0"
              value={amount}
              disabled={sending}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^\d.]/g, ''))
                reset()
              }}
              aria-label={`Amount of ${from.symbol} to send`}
            />
            <select
              className={cx(select, 'w-[104px] h-11 font-semibold')}
              style={CARET}
              value={fromMint}
              disabled={sending}
              onChange={(e) => {
                setFromMint(e.target.value)
                setAmount('')
                setDebounced('')
                reset()
              }}
              aria-label="Token to send"
            >
              {FROM.map((t) => (
                <option key={t.mint} value={t.mint}>
                  {t.symbol}
                </option>
              ))}
            </select>
          </span>
        </label>

        <div className="grid grid-cols-2 gap-3 max-phone:grid-cols-1">
          <label className="grid gap-2">
            <span className={cx(muted, small)}>To chain</span>
            <select className={cx(select, 'h-11')} style={CARET} value={chainId} disabled={sending} onChange={(e) => {
              setChainId(e.target.value as BridgeChain)
              reset()
            }}>
              {CHAINS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2">
            <span className={cx(muted, small)}>You receive</span>
            <select className={cx(select, 'h-11')} style={CARET} value={toToken} disabled={sending} onChange={(e) => {
              setToPick(e.target.value)
              reset()
            }}>
              {options.map((o) => (
                <option key={o.token} value={o.token}>
                  {o.symbol}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid gap-2">
          <span className={cx(muted, small)}>Receiving address on {chain.name}</span>
          <input
            className={cx(field, 'h-11 font-mono text-[13px]')}
            placeholder={chainId === 'SOL' ? 'Solana address' : '0x…'}
            spellCheck={false}
            autoComplete="off"
            value={toAddress}
            disabled={sending}
            onChange={(e) => {
              setToAddress(e.target.value)
              reset()
            }}
            aria-invalid={toAddress.trim() !== '' && !addressOk}
          />
          {toAddress.trim() !== '' && !addressOk && (
            <span className="text-[12px] text-bad-text">{solanaCheck && !solanaCheck.ok ? (EVM_ADDRESS.test(toAddress.trim()) ? 'That’s an EVM address: pick its chain above, or enter a Solana address.' : solanaCheck.reason || 'Not a valid Solana address.') : 'That isn’t an EVM address (0x followed by 40 hex characters).'}</span>
          )}
        </label>

        {units && !tooMuch && addressOk && quote.isError && <ErrorNote error={quote.error} what="A route" onRetry={() => quote.refetch()} />}
        {units && !tooMuch && addressOk && !quote.isError && !q && <div className={skelBlock('sm')} />}
        {q && !sent && (
          <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-[6px] text-[13px] [&_dd]:m-0 [&_dd]:text-right [&_dd]:tabular-nums [&_dt]:text-fg-2">
            <dt>You receive</dt>
            <dd className="font-semibold">
              {shortUnits(q.toAmount, q.toToken.decimals)} {q.toToken.symbol} on {chain.name}
              {q.toAmountUSD != null && <span className={muted}> ≈ {usdPrice(q.toAmountUSD)}</span>}
            </dd>
            <dt>At least</dt>
            <dd>
              {shortUnits(q.toAmountMin, q.toToken.decimals)} {q.toToken.symbol}
            </dd>
            <dt>Fees</dt>
            <dd>
              {usdPrice(q.feesUSD)} + {usdPrice(q.gasUSD)} network
            </dd>
            <dt>Arrives in</dt>
            <dd>{duration(q.durationSec)}</dd>
            <dt>Route</dt>
            <dd>{q.route} via LI.FI</dd>
          </dl>
        )}

        {sent && (
          <div data-note className={note(stage === 'failed' ? 'error' : undefined)} role="status">
            <b>{stage === 'done' ? 'Arrived.' : stage === 'failed' ? 'The transfer failed.' : 'Sent. Waiting for it to arrive…'}</b>{' '}
            {s?.message && stage !== 'done' && <span>{s.message} </span>}
            <a className={linkish} href={solscanTx(sent.signature)} target="_blank" rel="noreferrer">
              Solana transaction
            </a>
            {s?.receivingTx && sent.chain !== 'SOL' && (
              <>
                {' · '}
                <a className={linkish} href={s.receivingTx} target="_blank" rel="noreferrer">
                  {CHAINS.find((c) => c.id === sent.chain)?.name} transaction
                </a>
              </>
            )}
            {s?.explorer && (
              <>
                {' · '}
                <a className={linkish} href={s.explorer} target="_blank" rel="noreferrer">
                  Track on LI.FI
                </a>
              </>
            )}
          </div>
        )}
        {error && (
          <div data-note className={note('error')} role="alert">
            {error}
          </div>
        )}

        <button type="button" className={cx(btn('solid'), 'h-11 text-[15px]')} disabled={!q || tooMuch || sending || !wallet || !!sent} onClick={send}>
          {sent ? (stage === 'pending' ? 'Transfer in progress…' : 'Done') : action}
        </button>
        {sent && stage !== 'pending' && (
          <button type="button" className={cx(btn('ghost', 'sm'), 'justify-self-center')} onClick={reset}>
            New transfer
          </button>
        )}
        <p className={cx(muted, small, 'm-0 text-center')}>Double-check the address: transfers can’t be reversed.</p>
      </div>
    </section>
  )
}
