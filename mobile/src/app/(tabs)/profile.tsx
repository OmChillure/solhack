import { useState } from 'react'
import { Linking, View } from 'react-native'
import { usePortfolio } from '../../features/portfolio/api'
import { env } from '../../env'
import { useMe } from '../../hooks/queries'
import { useAuth } from '../../hooks/useAuth'
import { useTapeSigner, useTapeWallet } from '../../hooks/useTapeWallet'
import { shortAddr, timeAgo, usdPrice } from '../../lib/format'
import { WALLET_TITLE } from '../../lib/seeker'
import { AssetIcon, Badge, Btn, CopyButton, ErrorNote, Faint, Line, Muted, Note, Page, Panel, Row, SignInPanel, Skeleton, T, TextLink } from '../../ui/core'
import { useTheme } from '../../ui/theme'

const date = (d: string | Date) => new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

export default function ProfileScreen() {
  const { ready, authenticated } = useAuth()
  const { mode, toggle } = useTheme()
  return (
    <Page>
      {!ready ? <Skeleton height={200} /> : authenticated ? <Account /> : <SignInPanel title="Sign in to Tape" body={`Sign in with ${WALLET_TITLE}. Your Tape wallet is created on first sign-in.`} />}
      <Btn kind="ghost" label={mode === 'dark' ? 'Light mode' : 'Dark mode'} onPress={toggle} />
      <View style={{ alignItems: 'center' }}>
        <TextLink label="Data by CoinGecko API" href="https://www.coingecko.com/en/api" />
      </View>
    </Page>
  )
}

/** The user's Tape wallet (a Privy embedded wallet; Tape never sees its key) and how they sign in. */
function Account() {
  const { user, signOut } = useAuth()
  const me = useMe()
  const wallet = useTapeWallet()
  const { create } = useTapeSigner()
  const portfolio = usePortfolio()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const crypto = (portfolio.data?.holdings ?? []).filter((h) => h.kind === 'crypto')

  const logins = (user?.linked_accounts ?? []).flatMap((a) => {
    if (a.type === 'google_oauth') return [{ kind: 'Google', detail: a.email }]
    if (a.type === 'twitter_oauth') return [{ kind: 'X', detail: a.username ? `@${a.username}` : '' }]
    if (a.type === 'wallet' && a.chain_type === 'solana' && a.connector_type !== 'embedded') return [{ kind: 'Solana wallet', detail: shortAddr(a.address) }]
    return []
  })

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {error && <Note tone="error">{error}</Note>}
      <Panel style={{ gap: 14 }}>
        <Row>
          <T size={15} w={600}>Your Tape wallet</T>
          <Badge label="SOLANA" tone="solana" />
        </Row>
        {wallet ? (
          <>
            <Row>
              <T w={500} selectable style={{ flex: 1 }}>{wallet.address}</T>
              <CopyButton text={wallet.address} label="Copy address" />
            </Row>
            <Muted size={12}>The same wallet as on the website{wallet.createdAt ? `, created ${date(wallet.createdAt)}` : ''}. Its key is secured by Privy; Tape never sees it.</Muted>
            <TextLink label="View on Solscan ↗" href={`https://solscan.io/account/${wallet.address}`} />
            <TextLink label="Export private key on the website ↗" onPress={() => Linking.openURL(`${env.siteUrl}/app/?view=profile`).catch(() => {})} />
          </>
        ) : (
          <>
            <Muted>You don’t have a Tape wallet yet. It’s a Solana wallet secured by Privy.</Muted>
            <Btn label={busy ? 'Creating…' : 'Create my Tape wallet'} disabled={busy || !create} onPress={() => create && run(() => create())} />
          </>
        )}
      </Panel>

      {wallet && (
        <Panel style={{ gap: 12 }}>
          <View>
            <T size={15} w={600}>Crypto in this wallet</T>
            <Muted size={12}>Not counted in your portfolio. Keep a little SOL here: it pays network fees and new token accounts.</Muted>
          </View>
          {portfolio.isPending ? (
            <Skeleton height={48} />
          ) : portfolio.isError ? (
            <ErrorNote error={portfolio.error} what="Your balances" onRetry={() => portfolio.refetch()} />
          ) : crypto.length ? (
            crypto.map((h) => (
              <Row key={h.mint} gap={12}>
                <AssetIcon src={h.icon} name={h.name} />
                <View style={{ flex: 1 }}>
                  <T w={500} numberOfLines={1}>{h.name}</T>
                  <Faint num>{h.amount.toLocaleString('en-US', { maximumFractionDigits: 6 })} {h.symbol}</Faint>
                </View>
                <T w={600} num>{usdPrice(h.value)}</T>
              </Row>
            ))
          ) : (
            <Muted size={13}>None.</Muted>
          )}
        </Panel>
      )}

      <Panel style={{ gap: 12 }}>
        <T size={15} w={600}>Account</T>
        {logins.map((l) => <Line key={l.kind + l.detail} label={l.kind} value={l.detail || 'Connected'} />)}
        {me.data && <Line label="Member since" value={date(me.data.user.createdAt)} />}
        {me.data && <Line label="Last active" value={timeAgo(me.data.user.lastSeenAt)} />}
        <Btn kind="ghost" label="Sign out" disabled={busy} onPress={() => run(signOut)} />
      </Panel>
    </>
  )
}
