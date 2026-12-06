import { useLinkAccount, usePrivy, type WalletListEntry } from '@privy-io/react-auth'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { CopyButton } from '../../components/ui/bits'
import { BackButton } from '../../components/ui/BackButton'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useMe } from '../../hooks/queries'
import { timeAgo } from '../../lib/format'
import type { LinkedWallet } from '../../types'
import { badge, btn, cx, miniBtn, muted, note, panel, small } from '../../components/ui/styles'

type Chain = LinkedWallet['chain']

const CHAIN_INFO: Record<Chain, { label: string; networks: string; explorer: string; url: (a: string) => string }> = {
  solana: { label: 'Solana', networks: 'Solana', explorer: 'Solscan', url: (a) => `https://solscan.io/account/${a}` },
  ethereum: {
    label: 'Ethereum',
    networks: 'Ethereum, BNB Chain, Base and other EVM chains',
    explorer: 'Etherscan',
    url: (a) => `https://etherscan.io/address/${a}`,
  },
}

/** Wallet apps offered in the link modal for each chain. */
const LINK_LIST: Record<Chain, WalletListEntry[]> = {
  solana: ['phantom', 'solflare', 'backpack', 'detected_solana_wallets', 'wallet_connect_qr_solana'],
  ethereum: ['metamask', 'phantom', 'coinbase_wallet', 'okx_wallet', 'rainbow', 'detected_ethereum_wallets', 'wallet_connect'],
}

const CLIENT_NAMES: Record<string, string> = {
  phantom: 'Phantom',
  solflare: 'Solflare',
  backpack: 'Backpack',
  metamask: 'MetaMask',
  coinbase_wallet: 'Coinbase Wallet',
  okx_wallet: 'OKX Wallet',
  rainbow: 'Rainbow',
  wallet_connect: 'WalletConnect',
  privy: 'Privy',
}
const clientName = (c?: string | null) =>
  !c ? null : (CLIENT_NAMES[c] ?? c.replace(/[_-]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()))

/** Privy's error codes from linking, in words. Closing the modal is not an error. */
function linkErrorText(code: string): string | null {
  if (code === 'exited_link_flow' || code === 'exited_auth_flow') return null
  if (code === 'linked_to_another_user') return 'That wallet is already linked to a different Tape account. Unlink it there first.'
  if (code === 'cannot_link_more_of_type') return 'You have linked the maximum number of wallets of this kind.'
  return `Linking failed (${code}). Try again, or try another wallet app.`
}

const date = (iso: string) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

/** Profile: the wallets the user connected (sign-in + linked) and their account. Tape holds no wallets. */
export function ProfileView({ onBack }: { onBack: () => void }) {
  const me = useMe()
  const qc = useQueryClient()
  const { user, unlinkWallet } = usePrivy()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const { linkWallet } = useLinkAccount({
    onSuccess: () => {
      setError(null)
      qc.invalidateQueries({ queryKey: ['session'] })
    },
    onError: (code) => setError(linkErrorText(String(code))),
  })

  const wallets = (user?.linkedAccounts ?? [])
    .filter((a) => a.type === 'wallet' && (a.chainType === 'solana' || a.chainType === 'ethereum'))
    .map((a) => a as Extract<typeof a, { type: 'wallet' }>)
  const primary = user?.wallet?.address
  // Privy refuses to remove the last way to sign in.
  const canUnlink = (user?.linkedAccounts.length ?? 0) > 1

  const link = (chain: Chain) => {
    setError(null)
    linkWallet({
      walletChainType: chain === 'solana' ? 'solana-only' : 'ethereum-only',
      walletList: LINK_LIST[chain],
      description:
        chain === 'solana'
          ? 'Link another Solana wallet to your Tape account.'
          : 'Link an Ethereum wallet. The same address works on BNB Chain, Base and other EVM chains.',
    })
  }

  const unlink = async (address: string) => {
    if (!window.confirm(`Unlink ${address.slice(0, 6)}…${address.slice(-4)} from your Tape account?`)) return
    setBusy(address)
    setError(null)
    try {
      await unlinkWallet(address)
      qc.invalidateQueries({ queryKey: ['session'] })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unlinking failed. Try again.')
    } finally {
      setBusy(null)
    }
  }

  const u = me.data?.user
  const email = u?.email ?? user?.email?.address ?? null

  return (
    <div className="flex flex-col gap-4 max-w-[820px] w-full mx-auto">
      <header className="flex items-start gap-4 max-tablet:flex-wrap">
        <div>
          <h1 className="text-[22px] tracking-[-0.02em]">Profile</h1>
          <p className={cx(muted, 'mt-1')}>
            The wallets you connected to Tape. Trades are signed in these wallets; Tape never holds your funds or keys.
          </p>
        </div>
        <BackButton onClick={onBack} />
      </header>

      <section className={cx(panel, 'flex flex-col gap-4')} aria-labelledby="wallets-h">
        <div className="flex items-center gap-[10px] [&_h2]:text-[15px]">
          <h2 id="wallets-h">Your wallets</h2>
          <span className={cx(muted, small)}>{wallets.length} linked</span>
        </div>

        {error && (
          <div data-note className={note('error')} role="alert">
            {error}
          </div>
        )}

        <ul className="grid gap-3 m-0 p-0 list-none">
          {wallets.map((w) => {
            const chain = w.chainType as Chain
            const info = CHAIN_INFO[chain]
            const name = clientName(w.walletClientType)
            return (
              <li className="grid gap-2" key={`${chain}:${w.address}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={badge(chain)}>{info.label}</span>
                  {name && <span className="font-semibold">{name}</span>}
                  {w.address === primary && <span className={badge()}>Sign-in wallet</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2 py-[14px] px-4 rounded-[10px] border border-hair bg-surface-2 max-tablet:p-3">
                  <code
                    className="flex-[1_1_280px] min-w-0 font-mono text-[14px] [overflow-wrap:anywhere] max-tablet:basis-full max-tablet:text-[13px]"
                    title={w.address}
                  >{w.address}</code>
                  <CopyButton text={w.address} />
                  <a className={miniBtn} href={info.url(w.address)} target="_blank" rel="noreferrer">
                    {info.explorer} ↗
                  </a>
                  <button
                    type="button"
                    className={miniBtn}
                    onClick={() => unlink(w.address)}
                    disabled={!canUnlink || busy === w.address}
                    title={canUnlink ? 'Remove this wallet from your account' : 'Your only wallet can’t be removed'}
                  >
                    {busy === w.address ? 'Unlinking…' : 'Unlink'}
                  </button>
                </div>
                <p className={cx('m-0', muted, small)}>
                  Works on {info.networks}
                  {w.firstVerifiedAt ? ` · linked ${date(String(w.firstVerifiedAt))}` : ''}
                </p>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-wrap gap-[10px]">
          <button type="button" className={cx(btn('solid', 'sm'), 'max-tablet:flex-auto')} onClick={() => link('solana')}>
            + Link Solana wallet
          </button>
          <button type="button" className={cx(btn('ghost', 'sm'), 'max-tablet:flex-auto')} onClick={() => link('ethereum')}>
            + Link Ethereum wallet
          </button>
        </div>
        <p className="text-[13px] text-fg-2 max-w-[64ch]">
          Link a Solana wallet for xStocks and Ondo on Solana, and an Ethereum wallet for versions on Ethereum, BNB Chain
          and other EVM chains. Each wallet can belong to one Tape account.
        </p>
      </section>

      {me.isError && <ErrorNote error={me.error} what="Your account" onRetry={() => me.refetch()} />}

      <section className={cx(panel, 'flex flex-col gap-4')} aria-labelledby="acct-h">
        <div className="flex items-center gap-[10px] [&_h2]:text-[15px]">
          <h2 id="acct-h">Account</h2>
        </div>
        {me.isPending ? (
          <div className="block h-16 rounded-[10px] bg-surface-2 animate-shimmer motion-reduce:animate-none" aria-busy="true" />
        ) : (
          <dl className="grid grid-cols-1 gap-0 m-0 [&>div]:grid [&>div]:grid-cols-[140px_minmax(0,1fr)] [&>div]:items-center [&>div]:gap-3 [&>div]:py-[10px] [&>div]:border-t [&>div]:border-hair [&>div:first-child]:border-t-0 [&>div:first-child]:pt-0 [&_dt]:text-[12px] [&_dt]:text-fg-2 [&_dd]:m-0 [&_dd]:text-[14px] max-tablet:[&>div]:grid-cols-1 max-tablet:[&>div]:gap-1">
            {email && (
              <div>
                <dt>Email</dt>
                <dd>{email}</dd>
              </div>
            )}
            {u && (
              <>
                <div>
                  <dt>Member since</dt>
                  <dd>{date(u.createdAt)}</dd>
                </div>
                <div>
                  <dt>Last active</dt>
                  <dd>{timeAgo(u.lastSeenAt)}</dd>
                </div>
              </>
            )}
          </dl>
        )}
      </section>
    </div>
  )
}
