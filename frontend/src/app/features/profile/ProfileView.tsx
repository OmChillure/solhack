import { usePrivy } from '@privy-io/react-auth'
import { CopyButton } from '../../components/ui/bits'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useMe } from '../../hooks/queries'
import { timeAgo } from '../../lib/format'
import type { PlatformWallet } from '../../types'

const CHAIN_ORDER: PlatformWallet['chain'][] = ['solana', 'ethereum']

const CHAIN_INFO: Record<PlatformWallet['chain'], { label: string; network: string; explorer: string; url: (a: string) => string }> = {
  solana: { label: 'Solana', network: 'Solana mainnet', explorer: 'Solscan', url: (a) => `https://solscan.io/account/${a}` },
  ethereum: { label: 'Ethereum', network: 'Ethereum and EVM chains', explorer: 'Etherscan', url: (a) => `https://etherscan.io/address/${a}` },
}

const date = (iso: string) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

/** Profile: the user's Umbra platform wallets and the account they signed in with. */
export function ProfileView() {
  const me = useMe()
  const { user: privyUser } = usePrivy()
  const wallets = me.data?.platformWallets ?? (me.data?.platformWallet ? [me.data.platformWallet] : [])
  const u = me.data?.user
  const email = u?.email ?? privyUser?.email?.address ?? null

  return (
    <div className="profile">
      <header className="profile__head">
        <h1>Profile</h1>
        <p className="muted">Your Umbra wallets and the account you signed in with.</p>
      </header>

      {me.isError && <ErrorNote error={me.error} what="Your profile" onRetry={() => me.refetch()} />}

      {me.isPending ? (
        <section className="panel profile__card" aria-busy="true">
          <div className="skel-block profile__skel" />
        </section>
      ) : wallets.length ? (
        CHAIN_ORDER.map((chain) => {
          const w = wallets.find((x) => x.chain === chain)
          return w ? <WalletCard key={chain} wallet={w} /> : null
        })
      ) : (
        <section className="panel profile__card">
          <div className="note">
            Your Umbra wallets aren’t ready yet.{' '}
            <button type="button" className="linkish" onClick={() => me.refetch()}>
              Try again
            </button>
          </div>
        </section>
      )}

      <section className="panel profile__card" aria-labelledby="acct-h">
        <div className="profile__cardhead">
          <h2 id="acct-h">Signed in with</h2>
        </div>
        {me.isPending ? (
          <div className="skel-block profile__skel" aria-busy="true" />
        ) : (
          <dl className="profile__facts profile__facts--rows">
            <div>
              <dt>Wallet</dt>
              <dd>
                {u?.walletAddress ? (
                  <span className="profile__inline">
                    <code title={u.walletAddress}>{u.walletAddress}</code>
                    <CopyButton text={u.walletAddress} />
                  </span>
                ) : (
                  <span className="muted">Not linked</span>
                )}
              </dd>
            </div>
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

function WalletCard({ wallet }: { wallet: PlatformWallet }) {
  const info = CHAIN_INFO[wallet.chain]
  const id = `pw-${wallet.chain}`
  return (
    <section className="panel profile__card" aria-labelledby={id}>
      <div className="profile__cardhead">
        <h2 id={id}>{info.label} wallet</h2>
        <span className={`badge badge--chain badge--${wallet.chain}`}>{info.label}</span>
      </div>
      <div className="profile__addr">
        <code title={wallet.address}>{wallet.address}</code>
        <CopyButton text={wallet.address} />
        <a className="mini-btn" href={info.url(wallet.address)} target="_blank" rel="noreferrer">
          {info.explorer} ↗
        </a>
      </div>
      <dl className="profile__facts">
        <div>
          <dt>Created</dt>
          <dd>{date(wallet.createdAt)}</dd>
        </div>
        <div>
          <dt>Network</dt>
          <dd>{info.network}</dd>
        </div>
        <div>
          <dt>Custody</dt>
          <dd>Held by Umbra</dd>
        </div>
      </dl>
      <p className="profile__note">
        Umbra created this wallet for you when you signed in. Its private key is encrypted with AES-256-GCM and stored
        on our server; it is never shown or sent to your browser.
      </p>
    </section>
  )
}
