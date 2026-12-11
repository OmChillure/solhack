import { useQueryClient } from '@tanstack/react-query'
import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useBridgeQuote, useBridgeStatus, useWalletBalance, type BridgeChain } from '../../hooks/queries'
import { useTapeSigner, useTapeWallet } from '../../hooks/useTapeWallet'
import { shortAddr, usdPrice } from '../../lib/format'
import { base64ToBytes, fromUnits, LIFI_SOL, MaybeSentError, sendSigned, shortUnits, solscanTx, spendable, stillGood, toUnits, USDC_MINT, USDT_MINT } from '../../lib/solana'
import { Btn, ErrorNote, Faint, font, Line, Muted, Note, Panel, Row, Select, Sheet, Skeleton, T, TextLink } from '../../ui/core'
import { useColors } from '../../ui/theme'
import { refreshPortfolio } from '../portfolio/api'

/** What can leave the Tape wallet. SOL uses LI.FI's native-SOL address. */
const FROM = [
  { mint: USDC_MINT, symbol: 'USDC', decimals: 6 },
  { mint: USDT_MINT, symbol: 'USDT', decimals: 6 },
  { mint: LIFI_SOL, symbol: 'SOL', decimals: 9 },
] as const

const NATIVE = '0x0000000000000000000000000000000000000000'

/** Destination chains (LI.FI keys), their native coin and USDC contract. */
const CHAINS: { id: BridgeChain; name: string; native: string; usdc: string }[] = [
  { id: 'BAS', name: 'Base', native: 'ETH', usdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' },
  { id: 'ETH', name: 'Ethereum', native: 'ETH', usdc: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' },
  { id: 'ARB', name: 'Arbitrum', native: 'ETH', usdc: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831' },
  { id: 'OPT', name: 'Optimism', native: 'ETH', usdc: '0x0b2C639c533813f4Aa9D7837cAf62653d097Ff85' },
  { id: 'POL', name: 'Polygon', native: 'POL', usdc: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359' },
  { id: 'BSC', name: 'BNB Chain', native: 'BNB', usdc: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d' },
]

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/

function sendError(err: unknown): string {
  if (err instanceof MaybeSentError) return err.message
  const msg = err instanceof Error ? err.message : String(err)
  if (/reject|denied|cancel|closed|exited/i.test(msg)) return 'You cancelled the transaction.'
  if (/blockhash/i.test(msg)) return 'The quote expired before it was sent. Try again.'
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance to cover the transfer and network fees.'
  return msg || 'The transfer failed.'
}

const duration = (s: number | null) => (s == null ? '—' : s < 90 ? `about ${Math.max(1, Math.round(s))}s` : `about ${Math.round(s / 60)} min`)

/** Send tokens from the Tape wallet on Solana to another chain, routed by LI.FI. */
export function BridgeTool() {
  const c = useColors()
  const qc = useQueryClient()
  const focused = useIsFocused()
  const owner = useTapeWallet()?.address ?? null
  const wallet = useTapeSigner()

  const [fromMint, setFromMint] = useState<string>(USDC_MINT)
  const [chainId, setChainId] = useState<BridgeChain>('BAS')
  const [toKind, setToKind] = useState<'usdc' | 'native'>('usdc')
  const [amount, setAmount] = useState('')
  const [debounced, setDebounced] = useState('')
  const [toAddress, setToAddress] = useState('')
  const [review, setReview] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<{ signature: string; chain: BridgeChain } | null>(null)
  const [error, setError] = useState<{ text: string; signature?: string } | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(amount), 450)
    return () => clearTimeout(t)
  }, [amount])

  const from = FROM.find((t) => t.mint === fromMint)!
  const chain = CHAINS.find((x) => x.id === chainId)!
  const bal = useWalletBalance(owner, fromMint)
  const balance = bal.data?.amount ?? 0n
  const units = toUnits(debounced, from.decimals)
  const canSpend = spendable(balance, fromMint === LIFI_SOL)
  const tooMuch = units != null && units > canSpend
  const needsFeeSol = tooMuch && units != null && units <= balance
  const address = toAddress.trim()
  const addressOk = EVM_ADDRESS.test(address)

  const quote = useBridgeQuote(
    owner && units && !tooMuch && addressOk
      ? { toChain: chainId, fromToken: fromMint, toToken: toKind === 'usdc' ? chain.usdc : NATIVE, fromAmount: units.toString(), fromAddress: owner, toAddress: address, slippage: 0.005 }
      : null,
    sending || !!sent || !focused,
  )
  const q = quote.data
  // The quote on screen belongs to what is typed, not to the amount before the last keystroke.
  const settled = amount === debounced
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
  const clearAmount = () => {
    setAmount('')
    setDebounced('')
  }

  async function send() {
    if (!wallet.ready || !q) return
    const shown = q.toAmount
    setSending(true)
    setError(null)
    try {
      // A fresh quote right before signing, so its blockhash hasn't expired.
      const fresh = await quote.refetch()
      if (!fresh.data || fresh.isError) throw fresh.error ?? new Error('Could not get a fresh quote')
      if (!stillGood(shown, fresh.data.toAmount)) {
        setError({ text: 'The amount you would receive dropped by more than 1%. Check the new quote and send again.' })
        return
      }
      const signature = await sendSigned(await wallet.sign(base64ToBytes(fresh.data.transaction)))
      setSent({ signature, chain: chainId })
      clearAmount()
      qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
      refreshPortfolio(qc)
    } catch (err) {
      if (err instanceof MaybeSentError) clearAmount() // so one more tap can't send it twice
      setError({ text: sendError(err), signature: err instanceof MaybeSentError ? err.signature : undefined })
    } finally {
      setSending(false)
      setReview(false)
    }
  }

  let action: string
  if (!owner || !wallet.ready) action = 'Loading your wallet…'
  else if (!units) action = `Enter how much ${from.symbol} to send`
  else if (needsFeeSol) action = 'Leave 0.01 SOL for network fees'
  else if (tooMuch) action = `Not enough ${from.symbol}`
  else if (!addressOk) action = `Enter a ${chain.name} address`
  else if (!q) action = 'Finding a route…'
  else action = `Review transfer to ${chain.name}`

  const s = status.data
  const stage = !sent ? null : s?.status === 'DONE' ? 'done' : s?.status === 'FAILED' || s?.status === 'INVALID' ? 'failed' : 'pending'
  const input = { height: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.hair, color: c.text } as const

  return (
    <>
      <View style={{ gap: 4 }}>
        <T size={22} w={600}>Cross-chain transfer</T>
        <Muted>Move USDC, USDT or SOL from your Tape wallet on Solana to Base, Ethereum, Arbitrum, Optimism, Polygon or BNB Chain. LI.FI finds the bridge; your wallet signs one Solana transaction.</Muted>
      </View>

      <Panel style={{ gap: 16 }}>
        <View style={{ gap: 8 }}>
          <Row between>
            <Faint size={13}>You send</Faint>
            <Row gap={10}>
              <Faint num>{bal.isPending ? '…' : `${shortUnits(balance, from.decimals)} ${from.symbol}`}</Faint>
              <Pressable onPress={setMax} disabled={sending} hitSlop={8} accessibilityRole="button">
                <T size={12} w={600} color={c.text2}>Max</T>
              </Pressable>
            </Row>
          </Row>
          <Row>
            <TextInput
              value={amount}
              onChangeText={(v) => {
                setAmount(v.replace(/[^\d.]/g, ''))
                reset()
              }}
              editable={!sending}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={c.text3}
              accessibilityLabel={`Amount of ${from.symbol} to send`}
              style={[input, { flex: 1, fontFamily: font(600), fontSize: 18 }]}
            />
            <Select
              label="Token to send"
              value={fromMint}
              options={FROM.map((t) => ({ value: t.mint as string, label: t.symbol }))}
              disabled={sending}
              onChange={(v) => {
                setFromMint(v)
                clearAmount()
                reset()
              }}
              style={{ width: 112 }}
            />
          </Row>
        </View>

        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Faint size={13}>To chain</Faint>
            <Select label="To chain" value={chainId} options={CHAINS.map((x) => ({ value: x.id, label: x.name }))} disabled={sending} onChange={(v) => (setChainId(v), reset())} />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Faint size={13}>You receive</Faint>
            <Select label="You receive" value={toKind} options={[{ value: 'usdc', label: 'USDC' }, { value: 'native', label: chain.native }]} disabled={sending} onChange={(v) => (setToKind(v), reset())} />
          </View>
        </Row>

        <View style={{ gap: 8 }}>
          <Faint size={13}>Receiving address on {chain.name}</Faint>
          <TextInput
            value={toAddress}
            onChangeText={(v) => {
              setToAddress(v)
              reset()
            }}
            editable={!sending}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="0x…"
            placeholderTextColor={c.text3}
            accessibilityLabel={`Receiving address on ${chain.name}`}
            style={[input, { fontFamily: font(400), fontSize: 14 }]}
          />
          {!!address && !addressOk && <T size={12} color={c.badText}>That isn’t an EVM address (0x followed by 40 hex characters).</T>}
        </View>

        {units && !tooMuch && addressOk && quote.isError && <ErrorNote error={quote.error} what="A route" onRetry={() => quote.refetch()} />}
        {units && !tooMuch && addressOk && !quote.isError && !q && <Skeleton />}
        {q && !sent && (
          <View style={{ gap: 6 }}>
            <Line label="You receive" value={`${shortUnits(q.toAmount, q.toToken.decimals)} ${q.toToken.symbol}${q.toAmountUSD != null ? ` ≈ ${usdPrice(q.toAmountUSD)}` : ''}`} />
            <Line label="At least" value={`${shortUnits(q.toAmountMin, q.toToken.decimals)} ${q.toToken.symbol}`} />
            <Line label="Fees" value={`${usdPrice(q.feesUSD)} + ${usdPrice(q.gasUSD)} network`} />
            <Line label="Arrives in" value={duration(q.durationSec)} />
            <Line label="Route" value={`${q.route} via LI.FI`} />
          </View>
        )}

        {sent && (
          <Note tone={stage === 'failed' ? 'error' : 'plan'}>
            <T size={13} w={600}>{stage === 'done' ? 'Arrived.' : stage === 'failed' ? 'The transfer failed.' : 'Sent. Waiting for it to arrive…'}</T>
            {s?.message && stage !== 'done' && <T size={13}>{s.message}</T>}
            <TextLink label="Solana transaction ↗" href={solscanTx(sent.signature)} />
            {s?.receivingTx && <TextLink label={`${CHAINS.find((x) => x.id === sent.chain)?.name} transaction ↗`} href={s.receivingTx} />}
            {s?.explorer && <TextLink label="Track on LI.FI ↗" href={s.explorer} />}
          </Note>
        )}
        {error && (
          <Note tone="error">
            <T size={13}>{error.text}</T>
            {error.signature && <TextLink label="View on Solscan ↗" href={solscanTx(error.signature)} />}
          </Note>
        )}

        <Btn label={sent ? (stage === 'pending' ? 'Transfer in progress…' : 'Done') : action} disabled={!q || !settled || tooMuch || sending || !wallet.ready || !!sent} onPress={() => setReview(true)} />
        {sent && stage !== 'pending' && <Btn kind="ghost" size="sm" label="New transfer" onPress={reset} style={{ alignSelf: 'center' }} />}
        <Muted size={12} style={{ textAlign: 'center' }}>Double-check the address: transfers can’t be reversed.</Muted>
      </Panel>

      {/* The Tape wallet signs without asking again on a phone, so the last look happens here. */}
      {review && (
        <Sheet title="Review transfer" onClose={() => setReview(false)} locked={sending}>
          <View style={{ gap: 12 }}>
            <Line label="You send" value={`${amount} ${from.symbol}`} />
            {q && <Line label="You receive" value={`${shortUnits(q.toAmount, q.toToken.decimals)} ${q.toToken.symbol} on ${chain.name}`} />}
            <Line label="From" value={`Tape wallet ${owner ? shortAddr(owner) : ''}`} />
            <Faint size={13}>To this address on {chain.name}</Faint>
            <T size={14} w={500} selectable>{address}</T>
          </View>
          <Row>
            <Btn label="Back" kind="ghost" disabled={sending} onPress={() => setReview(false)} />
            <Btn label={sending ? 'Sending…' : !q ? 'Finding a route…' : `Send to ${chain.name}`} disabled={sending || !q} onPress={send} style={{ flex: 1 }} />
          </Row>
        </Sheet>
      )}
    </>
  )
}
