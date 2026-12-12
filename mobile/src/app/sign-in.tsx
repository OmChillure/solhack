import { useLoginWithSiws } from '@privy-io/expo'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { env } from '../env'
import { useAuth } from '../hooks/useAuth'
import { isSeeker, signInWithWallet, WALLET_TITLE, walletError } from '../lib/seeker'
import { Btn, Faint, IconButton, Muted, Note, Row, T, TapeMark } from '../ui/core'
import { useColors } from '../ui/theme'

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'))

/** Sign in with Seed Vault on a Seeker, or any Solana wallet app elsewhere. The account is the same one the website uses. */
export default function SignInScreen() {
  const c = useColors()
  const inset = useSafeAreaInsets()
  const { authenticated } = useAuth()
  const siws = useLoginWithSiws()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (authenticated) leave()
  }, [authenticated])

  async function withWallet() {
    setBusy(true)
    setError(null)
    try {
      const from = { domain: new URL(env.siteUrl).host, uri: env.siteUrl }
      const { message, signature } = await signInWithWallet(async (address) => (await siws.generateMessage({ wallet: { address }, from })).message)
      await siws.login({ message, signature, wallet: { walletClientType: isSeeker ? 'seeker' : 'mobile_wallet_adapter', connectorType: 'mobile_wallet_adapter' } })
    } catch (err) {
      setError(walletError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.ink, paddingTop: inset.top, paddingBottom: 24 + inset.bottom, paddingHorizontal: 20 }}>
      <Row style={{ height: 56, justifyContent: 'flex-end' }}>
        <IconButton name="close" label="Close" onPress={leave} filled />
      </Row>
      <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
        <TapeMark size={56} />
        <T size={30} w={600}>Sign in to Tape</T>
        <Muted size={15}>Buy whole funds of tokenized stocks on Solana. Your Tape wallet is created on first sign-in.</Muted>
      </View>
      <View style={{ gap: 10 }}>
        {error && <Note tone="error">{error}</Note>}
        <Btn label={busy ? `Waiting for ${WALLET_TITLE}…` : `Continue with ${WALLET_TITLE}`} disabled={busy} onPress={withWallet} />
        <Faint size={12} style={{ textAlign: 'center' }}>{isSeeker ? 'Seed Vault approves it on this phone.' : 'Opens a Solana wallet app on this phone, like Phantom or Solflare.'} It only signs a message: nothing is sent.</Faint>
      </View>
    </View>
  )
}
