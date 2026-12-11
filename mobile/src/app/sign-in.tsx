import { useLoginWithOAuth, useLoginWithSiws } from '@privy-io/expo'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { env } from '../env'
import { useAuth } from '../hooks/useAuth'
import { signInWithWallet, walletSignInError } from '../lib/seeker'
import { Btn, IconButton, Muted, Note, Row, T, TapeMark } from '../ui/core'
import { useColors } from '../ui/theme'

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'))

/** Sign in with the Seeker wallet, Google or X. The account is the same one the website uses. */
export default function SignInScreen() {
  const c = useColors()
  const inset = useSafeAreaInsets()
  const { authenticated } = useAuth()
  const oauth = useLoginWithOAuth()
  const siws = useLoginWithSiws()
  const [busy, setBusy] = useState<'wallet' | 'google' | 'twitter' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (authenticated) leave()
  }, [authenticated])

  async function withWallet() {
    setBusy('wallet')
    setError(null)
    try {
      const from = { domain: new URL(env.siteUrl).host, uri: env.siteUrl }
      const { message, signature } = await signInWithWallet(async (address) => (await siws.generateMessage({ wallet: { address }, from })).message)
      await siws.login({ message, signature, wallet: { walletClientType: 'seeker', connectorType: 'mobile_wallet_adapter' } })
    } catch (err) {
      setError(walletSignInError(err))
    } finally {
      setBusy(null)
    }
  }

  async function withOAuth(provider: 'google' | 'twitter') {
    setBusy(provider)
    setError(null)
    try {
      await oauth.login({ provider })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(/cancel|dismiss/i.test(msg) ? null : msg)
    } finally {
      setBusy(null)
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
        <Btn label={busy === 'wallet' ? 'Waiting for your wallet…' : 'Continue with Seeker wallet'} disabled={!!busy} onPress={withWallet} />
        <Btn kind="ghost" label={busy === 'google' ? 'Opening Google…' : 'Continue with Google'} disabled={!!busy} onPress={() => withOAuth('google')} />
        <Btn kind="ghost" label={busy === 'twitter' ? 'Opening X…' : 'Continue with X'} disabled={!!busy} onPress={() => withOAuth('twitter')} />
      </View>
    </View>
  )
}
