import { useQueryClient } from '@tanstack/react-query'
import { signature as asSignature, type Base64EncodedWireTransaction } from '@solana/kit'
import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useWalletBalance } from '../../hooks/queries'
import { useTapeSigner, useTapeWallet } from '../../hooks/useTapeWallet'
import { bytesToBase64, fromUnits, rpc, shortUnits, solscanTx, toUnits, USDC_MINT } from '../../lib/solana'
import { buildWithdrawTx, checkSolanaAddress } from '../../lib/withdraw'
import { Btn, Faint, font, Icon, Line, Muted, Note, Row, Sheet, T, TextLink } from '../../ui/core'
import { useColors } from '../../ui/theme'
import { refreshPortfolio } from './api'

type Step = { kind: 'form' } | { kind: 'review' } | { kind: 'sending' } | { kind: 'done'; signature: string; confirmed: boolean; text: string; to: string } | { kind: 'error'; message: string; signature?: string }

function sendError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/reject|denied|cancel|closed|exited/i.test(msg)) return 'You cancelled the withdrawal.'
  if (/insufficient|0x1\b|no record of a prior credit/i.test(msg)) return 'Not enough balance to cover the withdrawal and network fees.'
  if (/blockhash/i.test(msg)) return 'The transaction expired before it was sent. Try again.'
  return msg || 'The withdrawal failed.'
}

/** Waits up to 30 seconds for Solana to confirm. "unknown" is not a failure: it may still land. */
async function waitFor(sig: string): Promise<'confirmed' | 'failed' | 'unknown'> {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1500))
    try {
      const s = (await rpc.getSignatureStatuses([asSignature(sig)]).send()).value[0]
      if (s?.err) return 'failed'
      if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') return 'confirmed'
    } catch {
      /* a busy RPC: ask again */
    }
  }
  return 'unknown'
}

/** Move USDC out of the Tape wallet to a Solana address, with a review step before it is signed. */
export function WithdrawSheet({ onClose }: { onClose: () => void }) {
  const c = useColors()
  const qc = useQueryClient()
  const owner = useTapeWallet()?.address ?? null
  const wallet = useTapeSigner()
  const [amount, setAmount] = useState('')
  const [typed, setTyped] = useState('')
  const [step, setStep] = useState<Step>({ kind: 'form' })

  const balance = useWalletBalance(owner, USDC_MINT).data?.amount ?? 0n
  const raw = toUnits(amount, 6)
  const tooMuch = raw != null && raw > balance
  const to = typed.trim()
  const check = checkSolanaAddress(to, owner)
  const ready = !!raw && !tooMuch && check.ok && wallet.ready
  const busy = step.kind === 'sending'

  async function send() {
    if (!ready || !owner || !raw) return
    const text = `${amount} USDC`
    setStep({ kind: 'sending' })
    let signature: string | undefined
    try {
      const signed = await wallet.sign(await buildWithdrawTx({ owner, to, mint: USDC_MINT, amount: raw, decimals: 6 }))
      signature = await rpc.sendTransaction(bytesToBase64(signed) as Base64EncodedWireTransaction, { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
      const result = await waitFor(signature)
      if (result === 'failed') setStep({ kind: 'error', message: 'Solana rejected the withdrawal. Nothing was sent.', signature })
      else setStep({ kind: 'done', signature, confirmed: result === 'confirmed', text, to })
    } catch (err) {
      setStep({ kind: 'error', message: sendError(err), signature })
    }
    qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
    refreshPortfolio(qc)
  }

  const action = !raw ? 'Enter an amount' : tooMuch ? 'Not enough USDC' : !to ? 'Enter a Solana address' : !check.ok ? 'Check the address' : !wallet.ready ? 'Loading your wallet…' : 'Review withdrawal'
  const box = { height: 52, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: c.hair } as const

  return (
    <Sheet title={step.kind === 'review' || busy ? 'Review withdrawal' : 'Withdraw'} onClose={onClose} locked={busy}>
      {step.kind === 'done' ? (
        <>
          <View style={{ gap: 10, padding: 16, borderRadius: 12, backgroundColor: c.surface2 }}>
            <Row>
              <Icon name="check" size={16} color={c.goodText} />
              <T size={13} w={500} color={c.goodText}>{step.confirmed ? 'Withdrawal sent' : 'Sent, waiting for Solana to confirm'}</T>
            </Row>
            <T size={26} w={600} num>−{step.text}</T>
            <Muted size={12}>To {step.to}</Muted>
            {!step.confirmed && <Muted size={12}>Check Solscan before sending again, so it isn’t sent twice.</Muted>}
          </View>
          <TextLink label="View on Solscan ↗" href={solscanTx(step.signature)} />
          <Btn label="Done" onPress={onClose} />
        </>
      ) : step.kind === 'review' || busy ? (
        <>
          <View style={{ gap: 12 }}>
            <Line label="Amount" value={`${amount} USDC`} />
            <Faint size={13}>To this Solana address</Faint>
            <T size={14} w={500} selectable>{to}</T>
          </View>
          <Muted size={13}>Check the address: no one can undo a transfer.</Muted>
          <Row>
            <Btn label="Back" kind="ghost" disabled={busy} onPress={() => setStep({ kind: 'form' })} />
            <Btn label={busy ? 'Sending…' : 'Withdraw'} disabled={busy} onPress={send} style={{ flex: 1 }} />
          </Row>
        </>
      ) : (
        <>
          <View style={{ gap: 8 }}>
            <Row between>
              <Faint size={13}>Amount</Faint>
              <Pressable onPress={() => setAmount(balance > 0n ? fromUnits(balance, 6) : '')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Use full balance">
                <Muted size={12} num>{shortUnits(balance, 6)} USDC</Muted>
              </Pressable>
            </Row>
            <Row style={box}>
              <TextInput value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.text3} accessibilityLabel="Amount in USDC" style={{ flex: 1, padding: 0, fontFamily: font(500), fontSize: 20, color: c.text }} />
              <Muted w={500}>USDC</Muted>
            </Row>
          </View>
          <View style={{ gap: 8 }}>
            <Faint size={13}>To</Faint>
            <Row style={box}>
              <TextInput value={typed} onChangeText={setTyped} autoCapitalize="none" autoCorrect={false} placeholder="Solana address" placeholderTextColor={c.text3} accessibilityLabel="Solana address" style={{ flex: 1, padding: 0, fontFamily: font(400), fontSize: 14, color: c.text }} />
            </Row>
            {!check.ok && !!check.reason && <T size={12} color={c.badText}>{check.reason}</T>}
          </View>
          {step.kind === 'error' && (
            <Note tone="error">
              <T size={13}>{step.message}</T>
              {step.signature && <TextLink label="View on Solscan ↗" href={solscanTx(step.signature)} />}
            </Note>
          )}
          <Btn label={action} disabled={!ready} onPress={() => setStep({ kind: 'review' })} />
        </>
      )}
    </Sheet>
  )
}
