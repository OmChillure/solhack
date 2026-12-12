import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useWalletBalance } from '../../hooks/queries'
import { useAuth } from '../../hooks/useAuth'
import { shortAddr } from '../../lib/format'
import { depositFromWallet, isSeeker, WALLET_NAME, WALLET_TITLE, walletError } from '../../lib/seeker'
import { fromUnits, shortUnits, solscanTx, toUnits, USDC_MINT, waitForConfirmation } from '../../lib/solana'
import { Btn, Faint, font, Icon, Muted, Note, Row, Sheet, T, TextLink } from '../../ui/core'
import { useColors } from '../../ui/theme'
import { refreshPortfolio } from './api'

type Step = { kind: 'form' } | { kind: 'sending' } | { kind: 'done'; signature: string; confirmed: boolean; text: string; from: string } | { kind: 'error'; message: string }

/**
 * Top up the Tape wallet with USDC from Seed Vault (on a Seeker) or the phone's Solana wallet app.
 * The wallet shows the transfer and the user approves it there.
 */
export function DepositSheet({ tapeWallet, onClose }: { tapeWallet: string; onClose: () => void }) {
  const c = useColors()
  const qc = useQueryClient()
  const { user } = useAuth()
  // The wallet the user signed in with, if any: its balance is shown so they know what they can move.
  const linked = (user?.linked_accounts ?? []).flatMap((a) => (a.type === 'wallet' && a.chain_type === 'solana' && a.connector_type !== 'embedded' && a.address !== tapeWallet ? [a.address] : []))[0] ?? null
  const balance = useWalletBalance(linked, USDC_MINT).data?.amount ?? null
  const [amount, setAmount] = useState('')
  const [step, setStep] = useState<Step>({ kind: 'form' })
  const raw = toUnits(amount, 6)
  const busy = step.kind === 'sending'

  async function deposit() {
    if (!raw) return
    const text = `${amount} USDC`
    setStep({ kind: 'sending' })
    try {
      const { signature, from } = await depositFromWallet({ to: tapeWallet, amount: raw })
      const result = await waitForConfirmation(signature)
      if (result === 'failed') setStep({ kind: 'error', message: 'Solana rejected the deposit. Nothing was moved.' })
      else setStep({ kind: 'done', signature, confirmed: result === 'confirmed', text, from })
    } catch (err) {
      const message = walletError(err)
      setStep(message ? { kind: 'error', message } : { kind: 'form' })
    }
    if (linked) qc.invalidateQueries({ queryKey: ['wallet', 'balance', linked] })
    refreshPortfolio(qc)
  }

  const box = { height: 52, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: c.hair } as const

  return (
    <Sheet title="Deposit" onClose={onClose} locked={busy}>
      {step.kind === 'done' ? (
        <>
          <View style={{ gap: 10, padding: 16, borderRadius: 12, backgroundColor: c.surface2 }}>
            <Row>
              <Icon name="check" size={16} color={c.goodText} />
              <T size={13} w={500} color={c.goodText}>{step.confirmed ? 'Deposit received' : 'Sent, waiting for Solana to confirm'}</T>
            </Row>
            <T size={26} w={600} num>+{step.text}</T>
            <Muted size={12}>From {WALLET_TITLE} {shortAddr(step.from)}</Muted>
            {!step.confirmed && <Muted size={12}>Check Solscan before depositing again, so it isn’t sent twice.</Muted>}
          </View>
          <TextLink label="View on Solscan ↗" href={solscanTx(step.signature)} />
          <Btn label="Done" onPress={onClose} />
        </>
      ) : (
        <>
          <Muted>Move USDC from {WALLET_NAME} into your Tape wallet. {isSeeker ? 'Seed Vault' : 'Your wallet'} shows the transfer for you to approve.</Muted>
          <View style={{ gap: 8 }}>
            <Row between>
              <Faint size={13}>Amount</Faint>
              {linked && balance !== null && (
                <Pressable onPress={() => setAmount(balance > 0n ? fromUnits(balance, 6) : '')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Use full balance">
                  <Muted size={12} num>{shortUnits(balance, 6)} USDC in {shortAddr(linked)}</Muted>
                </Pressable>
              )}
            </Row>
            <Row style={box}>
              <TextInput value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))} editable={!busy} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.text3} accessibilityLabel="Amount in USDC" style={{ flex: 1, padding: 0, fontFamily: font(500), fontSize: 20, color: c.text }} />
              <Muted w={500}>USDC</Muted>
            </Row>
          </View>
          {step.kind === 'error' && <Note tone="error">{step.message}</Note>}
          <Btn label={busy ? `Waiting for ${WALLET_TITLE}…` : !raw ? 'Enter an amount' : `Deposit from ${WALLET_TITLE}`} disabled={!raw || busy} onPress={deposit} />
          <Muted size={12}>The wallet pays a small SOL network fee.</Muted>
        </>
      )}
    </Sheet>
  )
}
