import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useWalletBalance } from '../../hooks/queries'
import { useAuth } from '../../hooks/useAuth'
import { useTapeSigner, useTapeWallet } from '../../hooks/useTapeWallet'
import { shortAddr } from '../../lib/format'
import { fromUnits, MaybeSentError, sendSigned, shortUnits, solscanTx, toUnits, USDC_MINT, waitForConfirmation } from '../../lib/solana'
import { approveWithWallet, WALLET_TITLE, walletError } from '../../lib/seeker'
import { buildWithdrawTx, checkSolanaAddress } from '../../lib/withdraw'
import { Btn, Faint, font, Icon, Muted, Note, Row, Segmented, Sheet, T, TextLink } from '../../ui/core'
import { useColors } from '../../ui/theme'
import { refreshPortfolio } from './api'

type Step = { kind: 'form' } | { kind: 'approving' } | { kind: 'sending' } | { kind: 'done'; signature: string; confirmed: boolean; text: string; to: string } | { kind: 'error'; message: string; signature?: string }

function sendError(err: unknown): string {
  if (err instanceof MaybeSentError) return err.message
  const msg = err instanceof Error ? err.message : String(err)
  if (/reject|denied|cancel|closed|exited/i.test(msg)) return 'You cancelled the withdrawal.'
  if (/insufficient|0x1\b|no record of a prior credit/i.test(msg)) return 'Not enough balance to cover the withdrawal and network fees.'
  if (/blockhash/i.test(msg)) return 'The transaction expired before it was sent. Try again.'
  return msg || 'The withdrawal failed.'
}

/** Move USDC out of the Tape wallet: by default back to the wallet the user signed in with (Seed Vault on a Seeker), or to another address. */
export function WithdrawSheet({ onClose }: { onClose: () => void }) {
  const c = useColors()
  const qc = useQueryClient()
  const owner = useTapeWallet()?.address ?? null
  const wallet = useTapeSigner()
  const [amount, setAmount] = useState('')
  // The wallet the user signed in with: where a withdrawal goes unless they pick another address.
  const { user } = useAuth()
  const home = (user?.linked_accounts ?? []).flatMap((a) => (a.type === 'wallet' && a.chain_type === 'solana' && a.connector_type !== 'embedded' && a.address !== owner ? [a.address] : []))[0] ?? null
  const [dest, setDest] = useState<'home' | 'other'>(home ? 'home' : 'other')
  const [typed, setTyped] = useState('')
  const to = dest === 'home' ? home : typed.trim()
  const check = checkSolanaAddress(to ?? '', owner)
  const [step, setStep] = useState<Step>({ kind: 'form' })

  const balance = useWalletBalance(owner, USDC_MINT).data?.amount ?? 0n
  const raw = toUnits(amount, 6)
  const tooMuch = raw != null && raw > balance
  const ready = !!raw && !tooMuch && !!to && check.ok && wallet.ready
  const busy = step.kind === 'approving' || step.kind === 'sending'

  async function send() {
    if (!ready || !owner || !raw || !to) return
    const text = `${amount} USDC`
    setStep({ kind: 'approving' })
    try {
      await approveWithWallet(`Tape: withdraw ${text} from your Tape wallet ${owner} to ${to}.`)
    } catch (err) {
      const message = walletError(err)
      setStep(message ? { kind: 'error', message } : { kind: 'form' })
      return
    }
    setStep({ kind: 'sending' })
    let signature: string | undefined
    try {
      const signed = await wallet.sign(await buildWithdrawTx({ owner, to, mint: USDC_MINT, amount: raw, decimals: 6 }))
      signature = await sendSigned(signed)
      const result = await waitForConfirmation(signature)
      if (result === 'failed') setStep({ kind: 'error', message: 'Solana rejected the withdrawal. Nothing was sent.', signature })
      else setStep({ kind: 'done', signature, confirmed: result === 'confirmed', text, to })
    } catch (err) {
      if (err instanceof MaybeSentError) setAmount('') // so one more tap can't send it twice
      setStep({ kind: 'error', message: sendError(err), signature: err instanceof MaybeSentError ? err.signature : signature })
    }
    qc.invalidateQueries({ queryKey: ['wallet', 'balance', owner] })
    refreshPortfolio(qc)
  }

  const action = step.kind === 'approving' ? `Approve in ${WALLET_TITLE}…` : step.kind === 'sending' ? 'Sending…' : !raw ? 'Enter an amount' : tooMuch ? 'Not enough USDC' : !to ? 'Enter a Solana address' : !check.ok ? 'Check the address' : !wallet.ready ? 'Loading your wallet…' : dest === 'home' ? `Withdraw to ${WALLET_TITLE}` : 'Withdraw'
  const box = { height: 52, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: c.hair } as const

  return (
    <Sheet title="Withdraw" onClose={onClose} locked={busy}>
      {step.kind === 'done' ? (
        <>
          <View style={{ gap: 10, padding: 16, borderRadius: 12, backgroundColor: c.surface2 }}>
            <Row>
              <Icon name="check" size={16} color={c.goodText} />
              <T size={13} w={500} color={c.goodText}>{step.confirmed ? 'Withdrawal sent' : 'Sent, waiting for Solana to confirm'}</T>
            </Row>
            <T size={26} w={600} num>−{step.text}</T>
            <Muted size={12}>To {step.to === home ? `${WALLET_TITLE} ` : ''}{shortAddr(step.to)}</Muted>
            {!step.confirmed && <Muted size={12}>Check Solscan before sending again, so it isn’t sent twice.</Muted>}
          </View>
          <TextLink label="View on Solscan ↗" href={solscanTx(step.signature)} />
          <Btn label="Done" onPress={onClose} />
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
              <TextInput value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))} editable={!busy} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.text3} accessibilityLabel="Amount in USDC" style={{ flex: 1, padding: 0, fontFamily: font(500), fontSize: 20, color: c.text }} />
              <Muted w={500}>USDC</Muted>
            </Row>
          </View>
          <View style={{ gap: 8 }}>
            <Faint size={13}>To</Faint>
            {home && <Segmented value={dest} options={[{ value: 'home', label: WALLET_TITLE }, { value: 'other', label: 'Other address' }]} onChange={setDest} label="Send to" />}
            {dest === 'home' && home ? (
              <Row style={[box, { backgroundColor: c.surface2 }]}>
                <T w={500} num style={{ flex: 1 }}>{shortAddr(home, 6, 6)}</T>
                <Icon name="check" size={16} />
              </Row>
            ) : (
              <Row style={box}>
                <TextInput value={typed} onChangeText={setTyped} editable={!busy} autoCapitalize="none" autoCorrect={false} placeholder="Solana address" placeholderTextColor={c.text3} accessibilityLabel="Solana address" style={{ flex: 1, padding: 0, fontFamily: font(400), fontSize: 14, color: c.text }} />
              </Row>
            )}
            {!check.ok && !!check.reason && <T size={12} color={c.badText}>{check.reason}</T>}
          </View>
          {step.kind === 'error' && (
            <Note tone="error">
              <T size={13}>{step.message}</T>
              {step.signature && <TextLink label="View on Solscan ↗" href={solscanTx(step.signature)} />}
            </Note>
          )}
          <Btn label={action} disabled={!ready || busy} onPress={send} />
        </>
      )}
    </Sheet>
  )
}
