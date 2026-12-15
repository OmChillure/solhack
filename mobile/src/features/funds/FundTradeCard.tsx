import { useSigners } from '@privy-io/expo'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, Switch, TextInput, View } from 'react-native'
import { useAuth } from '../../hooks/useAuth'
import { useWalletBalance } from '../../hooks/queries'
import { useTapeSigner, useTapeWallet } from '../../hooks/useTapeWallet'
import { usdPrice } from '../../lib/format'
import { base64ToBytes, bytesToBase64, fromUnits, toUnits, USDC_MINT } from '../../lib/solana'
import { Btn, Faint, font, Line, Muted, Panel, Row, SideSwitch, T, type TradeSide } from '../../ui/core'
import { useColors } from '../../ui/theme'
import { refreshPortfolio } from '../portfolio/api'
import { executeFundOrder, quoteFundTrade, setAutoRebalance, useFundPosition, useFundSigner, type FundOrder, type FundQuote, type TradeRequest } from './trade'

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

/**
 * Buy or sell a whole fund from the Tape wallet: one swap per stock, priced together, approved in
 * one go. On a first buy the user can let Tape rebalance the fund for them: that adds Tape's signer
 * to their wallet, which the server then uses only for this fund's weekday rebalance.
 */
export function FundTradeCard({ slug, listed, minWeight }: { slug: string; listed: boolean; minWeight: number }) {
  const c = useColors()
  const { authenticated, connect } = useAuth()
  const owner = useTapeWallet()?.address ?? null
  const wallet = useTapeSigner()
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

  const held = position.data?.valueUsd ?? 0
  const amount = toUnits(text, 6)
  const balance = usdc.data?.amount ?? 0n
  const tooMuch = side === 'buy' && amount !== null && amount > balance
  const canAuto = !!signer.data?.signerId && !position.data?.autoRebalance
  // Below this every stock can't get its $1 minimum, so the smallest ones are skipped.
  const fullFundFrom = minWeight > 0 && Number.isFinite(minWeight) ? Math.ceil(1 / minWeight) : 0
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

  async function allowTape() {
    await addSigners({ address: owner!, signers: [{ signerId: signer.data!.signerId!, policyIds: [] }] }).catch((err) => {
      if (!alreadyAdded(err)) throw err
    })
    await setAutoRebalance(slug, true)
  }

  async function confirm(shown: FundQuote, req: TradeRequest, at: number) {
    if (!wallet.ready || !owner) return setPhase({ kind: 'error', message: 'Your Tape wallet is still loading. Try again in a moment.' })
    try {
      if (req.side === 'buy' && auto && canAuto) {
        setPhase({ kind: 'sending', step: 'Allowing Tape to rebalance this fund…' })
        await allowTape()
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

      const signed: { requestId: string; signedTransaction: string }[] = []
      for (const [i, t] of fresh.transactions.entries()) {
        setPhase({ kind: 'sending', step: `Signing swap ${i + 1} of ${fresh.transactions.length}…` })
        signed.push({ requestId: t.requestId, signedTransaction: bytesToBase64(await wallet.sign(base64ToBytes(t.transaction))) })
      }

      setPhase({ kind: 'sending', step: `Sending ${signed.length} swaps…` })
      const { order } = await executeFundOrder(fresh.order.id, signed)
      setPhase({ kind: 'done', order })
      setText('')
    } catch (err) {
      setPhase({ kind: 'error', message: errorText(err) })
    } finally {
      // Even after an error some swaps may have landed.
      qc.invalidateQueries({ queryKey: ['funds', slug, 'position'] })
      qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
      refreshPortfolio(qc)
    }
  }

  async function toggleAuto(on: boolean) {
    if (!owner) return
    try {
      if (on) await allowTape()
      else await setAutoRebalance(slug, false)
      qc.invalidateQueries({ queryKey: ['funds', slug, 'position'] })
    } catch (err) {
      setPhase({ kind: 'error', message: errorText(err) })
    }
  }

  const reset = () => setPhase({ kind: 'idle' })

  return (
    <Panel style={{ gap: 18 }}>
      <SideSwitch value={side} onChange={(s) => !busy && (setSide(s), reset())} />

      {authenticated && position.data && held > 0 && (
        <View style={{ gap: 8 }}>
          <Line label="Your position" value={usdPrice(held)} />
          {signer.data?.signerId && (
            <Row between>
              <Muted size={13}>Auto-rebalance</Muted>
              <Switch value={position.data.autoRebalance} onValueChange={toggleAuto} disabled={busy} trackColor={{ true: c.good, false: c.surface3 }} thumbColor="#fff" accessibilityLabel="Auto-rebalance" />
            </Row>
          )}
        </View>
      )}

      {phase.kind === 'review' ? (
        <Review quote={phase.quote} side={phase.req.side} auto={phase.req.side === 'buy' && canAuto ? auto : null} onAuto={setAuto} onConfirm={() => confirm(phase.quote, phase.req, phase.at)} onBack={reset} />
      ) : phase.kind === 'done' ? (
        <Result order={phase.order} onDone={reset} />
      ) : (
        <>
          {side === 'buy' ? (
            <View style={{ gap: 8 }}>
              <Row between>
                <Faint size={13}>Amount</Faint>
                {owner && (
                  <Pressable onPress={() => setText(fromUnits(balance, 6))} hitSlop={8} accessibilityRole="button" accessibilityLabel="Use full balance">
                    <Muted size={12} num>{fromUnits(balance, 6)} USDC</Muted>
                  </Pressable>
                )}
              </Row>
              <Row style={{ height: 52, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: c.hair }}>
                <TextInput
                  value={text}
                  onChangeText={(v) => (setText(v.replace(/[^0-9.]/g, '')), reset())}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={c.text3}
                  editable={!busy}
                  accessibilityLabel="Amount in USDC"
                  style={{ flex: 1, padding: 0, fontFamily: font(500), fontSize: 20, color: c.text }}
                />
                <Muted w={500}>USDC</Muted>
              </Row>
              {fullFundFrom > 0 && <Muted size={12}>Every stock from ${fullFundFrom}; below that the smallest are skipped.</Muted>}
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              <Faint size={13}>Sell</Faint>
              <Row>
                {SELL_SHARES.map((s) => (
                  <Pressable key={s.label} onPress={() => !busy && (setShare(s.fraction), reset())} accessibilityRole="radio" accessibilityState={{ checked: share === s.fraction }} style={{ flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: share === s.fraction ? c.surface3 : c.surface2 }}>
                    <T w={500} color={share === s.fraction ? c.text : c.text3}>{s.label}</T>
                  </Pressable>
                ))}
              </Row>
              {held > 0 && <Muted size={12}>About {usdPrice(held * share)} of your {usdPrice(held)}</Muted>}
            </View>
          )}

          {phase.kind === 'error' && <T size={13} color={c.badText}>{phase.message}</T>}
          {phase.kind === 'sending' && <Muted size={13}>{phase.step}</Muted>}

          <Btn
            onPress={authenticated ? review : connect}
            disabled={authenticated && (busy || !request() || tooMuch || (side === 'buy' && !listed))}
            label={
              !authenticated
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
                          : 'Review'
            }
          />
        </>
      )}
    </Panel>
  )
}

function Review({ quote, side, auto, onAuto, onConfirm, onBack }: { quote: FundQuote; side: 'buy' | 'sell'; auto: boolean | null; onAuto: (v: boolean) => void; onConfirm: () => void; onBack: () => void }) {
  const c = useColors()
  const s = quote.order.summary
  return (
    <View style={{ gap: 12 }}>
      <Line label={side === 'buy' ? 'You pay' : 'You sell'} value={usdPrice(s.inUsd)} />
      <Line label={side === 'buy' ? 'Stocks you get' : 'USDC you get'} value={usdPrice(s.outUsd)} />
      <Line label="Fees and spread" value={usdPrice(s.costUsd)} />
      {s.depositUsd > 0 && <Line label="Account deposits (refundable)" value={usdPrice(s.depositUsd)} />}
      <Line label="Swaps" value={String(s.swaps)} />
      {s.blocked.length > 0 && (
        <Muted size={12}>
          Skipped for now (no fair price): {s.blocked.map((b) => b.ticker).join(', ')}. {side === 'buy' ? 'Their share stays in USDC.' : 'They stay in your wallet.'}
        </Muted>
      )}
      {auto !== null && (
        <Row gap={12}>
          <Muted size={12} style={{ flex: 1 }}>Rebalance automatically. Tape may sign this fund’s rebalance trades from your wallet on weekdays after the US open. You can turn it off any time.</Muted>
          <Switch value={auto} onValueChange={onAuto} trackColor={{ true: c.good, false: c.surface3 }} thumbColor="#fff" accessibilityLabel="Rebalance automatically" />
        </Row>
      )}
      <Row>
        <Btn label="Back" kind="ghost" onPress={onBack} />
        <Btn label={side === 'buy' ? 'Buy fund' : 'Sell'} onPress={onConfirm} style={{ flex: 1 }} />
      </Row>
    </View>
  )
}

function Result({ order, onDone }: { order: FundOrder; onDone: () => void }) {
  const done = order.legs.filter((l) => l.status === 'done')
  const failed = order.legs.filter((l) => l.status === 'failed')
  const got = done.reduce((s, l) => s + (l.outUsd ?? 0), 0)
  return (
    <View style={{ gap: 12 }}>
      <T size={15} w={600}>
        {order.status === 'done' ? 'Done' : order.status === 'partial' ? 'Partly done' : 'Nothing went through'}: {done.length} of {order.legs.length} swaps
      </T>
      {done.length > 0 && <Line label={order.kind === 'sell' ? 'USDC received' : 'Stocks bought'} value={usdPrice(got)} />}
      {failed.length > 0 && (
        <Muted size={12}>
          Didn’t go through: {failed.map((l) => l.ticker).join(', ')}. {order.kind === 'sell' ? 'They stayed in your wallet.' : 'Their USDC stayed in your wallet.'}
        </Muted>
      )}
      <Btn label="OK" kind="ghost" onPress={onDone} />
    </View>
  )
}
