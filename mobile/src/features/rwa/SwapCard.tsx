import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { executeSwap, useSwapOrder, useTokenScale, useWalletBalance } from '../../hooks/queries'
import { useAuth } from '../../hooks/useAuth'
import { useTapeSigner, useTapeWallet } from '../../hooks/useTapeWallet'
import { usdPrice } from '../../lib/format'
import { base64ToBytes, bytesToBase64, fromUnits, scaleDown, scaleUp, shortUnits, SOL_MINT, solscanTx, toUnits, UNSCALED, USDC_MINT, type Scale } from '../../lib/solana'
import { AssetIcon, Badge, Btn, ErrorNote, Faint, font, Icon, Line, Muted, Note, Panel, Row, Sheet, SideSwitch, T, TextLink, type TradeSide } from '../../ui/core'
import { useColors } from '../../ui/theme'
import { refreshPortfolio } from '../portfolio/api'

export interface SwapTarget {
  mint: string
  coinId: string
  symbol: string
  issuer: string
  image?: string | null
}

/** Below this, the wallet can't reliably pay network fees and new token-account rent. */
const MIN_SOL_FOR_FEES = 3_000_000n // 0.003 SOL
const USDC_ICON = 'https://coin-images.coingecko.com/coins/images/6319/large/usdc.png'
const SLIPPAGE = [1, 5, 10] as const

type Status =
  | { kind: 'idle' }
  | { kind: 'signing' }
  | { kind: 'done'; signature: string; side: TradeSide; paid: string; got: string; gotUsd: number | null; version: SwapTarget }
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
 * Trade one of an asset's Solana versions: USDC on one side, the chosen version on the other. The
 * Tape wallet signs; Jupiter fills. The slippage cap is enforced here: an order that allows more,
 * or a price that moves past it before signing, is not signed.
 */
export function SwapCard({ versions, mint, best, onPick }: { versions: SwapTarget[]; mint: string; best?: string; onPick: (mint: string) => void }) {
  const c = useColors()
  const qc = useQueryClient()
  const { authenticated, connect } = useAuth()
  const owner = useTapeWallet()?.address ?? null
  const wallet = useTapeSigner()

  const [side, setSide] = useState<TradeSide>('buy')
  const [amount, setAmount] = useState('')
  const [debounced, setDebounced] = useState('')
  const [exact, setExact] = useState<{ text: string; raw: bigint } | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [slippage, setSlippage] = useState<number>(1)
  const [sheet, setSheet] = useState<'version' | 'slippage' | null>(null)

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
  const lowSol = solBal.isSuccess && (solBal.data?.amount ?? 0n) < MIN_SOL_FOR_FEES
  const busy = status.kind === 'signing'

  const quote = useSwapOrder(units && owner && !tooMuch ? { inputMint: from.mint, outputMint: to.mint, amount: units.toString(), taker: owner } : null, busy || status.kind === 'done')
  const q = quote.data
  // The quote on screen belongs to what is typed, not to the amount before the last keystroke.
  const settled = amount === debounced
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
    if (busy) return
    setSide(buying ? 'sell' : 'buy')
    setText('')
  }

  async function submit() {
    if (!wallet.ready || !q) return
    const shown = BigInt(q.outAmount)
    const paid = `${amount} ${from.symbol}`
    setStatus({ kind: 'signing' })
    try {
      // A fresh order right before signing, so the price and blockhash still hold.
      const fresh = await quote.refetch()
      if (!fresh.data || fresh.isError) throw fresh.error ?? new Error('Could not get a fresh price')
      const f = fresh.data
      if (BigInt(f.outAmount) * 10_000n < shown * BigInt(Math.round(10_000 - slippage * 100))) {
        setStatus({ kind: 'error', message: `The price moved by more than your ${slippage}% cap. Check the new amount and confirm again.` })
        return
      }
      if ((1 - Number(f.minOutAmount) / Number(f.outAmount)) * 100 > slippage + 0.001) {
        setStatus({ kind: 'error', message: `The new quote allows more than your ${slippage}% slippage cap. Try again.` })
        return
      }
      const signed = await wallet.sign(base64ToBytes(f.transaction))
      const { signature } = await executeSwap(bytesToBase64(signed), f.requestId)
      setStatus({ kind: 'done', signature, side, paid, got: `${shortUnits(scaleUp(f.outAmount, outScale), f.outputToken.decimals)} ${to.symbol}`, gotUsd: f.outUsd, version })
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
  else if (!owner || !wallet.ready) action = 'Loading your wallet…'
  else if (!units) action = 'Enter an amount'
  else if (tooMuch) action = `Not enough ${from.symbol}`
  else if (busy) action = 'Trading…'
  else if (!q) action = 'Getting best price…'
  else if (overCap) action = `Slippage above your ${slippage}% cap`
  else action = 'Trade'
  const ready = authenticated && wallet.ready && !!q && settled && !tooMuch && !busy && !overCap

  const many = versions.length > 1
  const versionChip = <TokenChip symbol={version.symbol} image={version.image} onPress={many && !busy ? () => setSheet('version') : undefined} />
  const usdcChip = <TokenChip symbol="USDC" image={USDC_ICON} />

  return (
    <Panel style={{ gap: 16 }}>
      <Row>
        <View style={{ flex: 1 }}>
          <SideSwitch value={side} onChange={(v) => v !== side && flip()} />
        </View>
        <Pressable onPress={() => setSheet('slippage')} accessibilityRole="button" accessibilityLabel="Max slippage" style={{ height: 42, paddingHorizontal: 12, borderRadius: 10, justifyContent: 'center', backgroundColor: c.surface2 }}>
          <T size={13} w={500} num color={c.text2}>{slippage}%</T>
        </Pressable>
      </Row>

      {status.kind === 'done' ? (
        <Done status={status} onAgain={() => setStatus({ kind: 'idle' })} />
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <Box
              label="You pay"
              right={
                authenticated && owner ? (
                  <Row gap={10}>
                    <Faint num>{balText(from)}</Faint>
                    {[50, 100].map((p) => (
                      <Pressable key={p} disabled={busy || from.balance === 0n} onPress={() => setShare(p)} hitSlop={8} accessibilityRole="button">
                        <T size={12} w={600} color={c.text2} style={{ opacity: from.balance === 0n ? 0.4 : 1 }}>{p === 100 ? 'Max' : '50%'}</T>
                      </Pressable>
                    ))}
                  </Row>
                ) : null
              }
              foot={q?.inUsd ? `≈ ${usdPrice(q.inUsd)}` : ''}
            >
              <TextInput
                value={amount}
                onChangeText={(v) => {
                  setExact(null)
                  setAmount(v.replace(/[^\d.]/g, ''))
                  if (!busy) setStatus({ kind: 'idle' })
                }}
                editable={!busy}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={c.text3}
                accessibilityLabel={`Amount of ${from.symbol}`}
                style={{ flex: 1, padding: 0, fontFamily: font(600), fontSize: 28, color: c.text }}
              />
              {buying ? usdcChip : versionChip}
            </Box>
            <View style={{ alignItems: 'center', marginVertical: -20, zIndex: 1 }}>
              <Pressable onPress={flip} accessibilityRole="button" accessibilityLabel="Switch buy and sell" style={{ width: 38, height: 38, borderRadius: 99, borderWidth: 4, borderColor: c.surface, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="swap" size={14} color={c.text2} />
              </Pressable>
            </View>
            <Box label="You get" right={authenticated && owner ? <Faint num>{balText(to)}</Faint> : null} foot={q?.outUsd ? `≈ ${usdPrice(q.outUsd)}` : ''}>
              <T size={28} w={600} num numberOfLines={1} adjustsFontSizeToFit color={getText ? c.text : c.text3} style={{ flex: 1 }}>{getText || '0.00'}</T>
              {buying ? versionChip : usdcChip}
            </Box>
          </View>

          {authenticated && owner && lowSol && <Muted size={12}>Network fees need about 0.003 SOL in your Tape wallet.</Muted>}
          {units && !tooMuch && quote.isError && <ErrorNote error={quote.error} what="A price" onRetry={() => quote.refetch()} />}
          {status.kind === 'error' && <Note tone="error">{status.message}</Note>}

          <Btn label={action} onPress={authenticated ? submit : connect} disabled={authenticated && !ready} />

          {q && (
            <View style={{ gap: 6 }}>
              <Line label="You get at least" value={`${shortUnits(scaleUp(q.minOutAmount, outScale), q.outputToken.decimals)} ${to.symbol}`} />
              <Line label="Max slippage" value={`${slippage}%${overCap ? ` (quote allows ${quoteSlip.toFixed(1)}%)` : ''}`} color={overCap ? c.badText : undefined} />
              <Line label="Fees" value={`${q.feeBps / 100}% · ${q.gasless ? 'no network fee' : `${shortUnits(String(q.networkFeeLamports), 9)} SOL network`}`} />
            </View>
          )}
        </>
      )}

      {sheet === 'slippage' && (
        <Sheet title="Max slippage" onClose={() => setSheet(null)}>
          <Muted size={13}>The most the price can move before the trade stops.</Muted>
          <Row>
            {SLIPPAGE.map((s) => (
              <Btn key={s} label={`${s}%`} kind={slippage === s ? 'solid' : 'ghost'} onPress={() => (setSlippage(s), setSheet(null))} style={{ flex: 1 }} />
            ))}
          </Row>
        </Sheet>
      )}
      {sheet === 'version' && (
        <Sheet title="Version" onClose={() => setSheet(null)}>
          <View>
            {versions.map((x) => (
              <Pressable key={x.mint} onPress={() => (onPick(x.mint), setText(''), setSheet(null))} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                <AssetIcon src={x.image} name={x.symbol} size={32} />
                <View style={{ flex: 1 }}>
                  <Row gap={6}>
                    <T w={600}>{x.symbol}</T>
                    {x.mint === best && <Badge label="Most for your money" tone="best" />}
                  </Row>
                  <Faint numberOfLines={1}>{x.issuer}</Faint>
                </View>
                {x.mint === version.mint && <Icon name="check" size={16} />}
              </Pressable>
            ))}
          </View>
        </Sheet>
      )}
    </Panel>
  )
}

/** What the card shows once a trade lands. */
function Done({ status, onAgain }: { status: Extract<Status, { kind: 'done' }>; onAgain: () => void }) {
  const c = useColors()
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 14, padding: 16, borderRadius: 12, backgroundColor: c.surface2 }}>
        <Row>
          <Icon name="check" size={16} color={c.goodText} />
          <T size={13} w={500} color={c.goodText}>Trade complete</T>
        </Row>
        <Row gap={12}>
          <AssetIcon src={status.side === 'buy' ? status.version.image : USDC_ICON} name={status.got} size={36} />
          <View style={{ flex: 1 }}>
            <T size={24} w={600} num numberOfLines={1} adjustsFontSizeToFit>+{status.got}</T>
            {status.gotUsd != null && <Muted size={13} num>≈ {usdPrice(status.gotUsd)}</Muted>}
          </View>
        </Row>
      </View>
      <Line label="Paid" value={status.paid} />
      <Line label="Version" value={`${status.version.symbol} · ${status.version.issuer}`} />
      <Line label="Transaction" value={<TextLink label="View on Solscan ↗" href={solscanTx(status.signature)} />} />
      <Btn label="Trade again" onPress={onAgain} />
    </View>
  )
}

function Box({ label, right, children, foot }: { label: string; right?: ReactNode; children: ReactNode; foot?: string }) {
  const c = useColors()
  return (
    <View style={{ gap: 10, borderRadius: 12, borderWidth: 1, borderColor: c.hair, paddingHorizontal: 16, paddingVertical: 12 }}>
      <Row between>
        <Faint size={13}>{label}</Faint>
        {right}
      </Row>
      <Row gap={12}>{children}</Row>
      <Faint num>{foot || ' '}</Faint>
    </View>
  )
}

function TokenChip({ symbol, image, onPress }: { symbol: string; image?: string | null; onPress?: () => void }) {
  const c = useColors()
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingLeft: 5, paddingRight: 12, borderRadius: 99, backgroundColor: c.surface2 }}>
      <AssetIcon src={image} name={symbol} size={26} />
      <T w={600}>{symbol}</T>
      {onPress && <Icon name="chevron" size={14} color={c.text3} />}
    </Pressable>
  )
}
