import { usePrivy } from '@privy-io/react-auth'
import { CopyButton } from '../../components/ui/bits'
import { BackButton } from '../../components/ui/BackButton'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useMe } from '../../hooks/queries'
import { timeAgo } from '../../lib/format'
import { badge, cx, miniBtn, muted, panel, skel, small } from '../../components/ui/styles'

const CLIENT_NAMES: Record<string, string> = {
  phantom: 'Phantom',
  solflare: 'Solflare',
  backpack: 'Backpack',
  wallet_connect: 'WalletConnect',
}
const clientName = (c?: string | null) =>
  !c ? 'Wallet' : (CLIENT_NAMES[c] ?? c.replace(/[_-]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()))

const date = (iso: string) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

/** Profile: the user's Tape wallet (created at sign-up, key held encrypted by Tape) and how they sign in. */
export function ProfileView({ onBack }: { onBack: () => void }) {
  const me = useMe()
  const { user } = usePrivy()

  const wallet = me.data?.platformWallet ?? null
  const u = me.data?.user

  // How this account signs in: read-only, from Privy.
  const logins = (user?.linkedAccounts ?? []).flatMap((a) => {
    if (a.type === 'wallet' && a.chainType === 'solana') return [{ key: `w:${a.address}`, kind: clientName(a.walletClientType), detail: short(a.address) }]
    if (a.type === 'google_oauth') return [{ key: `g:${a.email}`, kind: 'Google', detail: a.email }]
    if (a.type === 'twitter_oauth') return [{ key: `x:${a.username}`, kind: 'X', detail: a.username ? `@${a.username}` : '' }]
    return []
  })
  const email = u?.email ?? user?.google?.email ?? user?.email?.address ?? null

  return (
    <div className="flex flex-col gap-4 w-full">
      <header className="flex items-start gap-4 max-tablet:flex-wrap">
        <div>
          <h1 className="text-[22px] tracking-[-0.02em]">Profile</h1>
          <p className={cx(muted, 'mt-1')}>Your Tape wallet and how you sign in.</p>
        </div>
        <BackButton onClick={onBack} />
      </header>

      {me.isError && <ErrorNote error={me.error} what="Your account" onRetry={() => me.refetch()} />}

      <section className={cx(panel, 'flex flex-col gap-4')} aria-labelledby="wallet-h">
        <div className="flex items-center gap-[10px] [&_h2]:text-[15px]">
          <h2 id="wallet-h">Your Tape wallet</h2>
          <span className={badge('solana')}>Solana</span>
        </div>

        {me.isPending ? (
          <span className={cx(skel, 'h-[52px]! rounded-[10px]!')} aria-busy="true" />
        ) : wallet ? (
          <>
            <div className="flex flex-wrap items-center gap-2 py-[14px] px-4 rounded-[10px] border border-hair bg-surface-2 max-tablet:p-3">
              <code
                className="flex-[1_1_280px] min-w-0 font-mono text-[14px] [overflow-wrap:anywhere] max-tablet:basis-full max-tablet:text-[13px]"
                title={wallet.address}
              >{wallet.address}</code>
              <CopyButton text={wallet.address} />
              <a className={miniBtn} href={`https://solscan.io/account/${wallet.address}`} target="_blank" rel="noreferrer">
                Solscan ↗
              </a>
            </div>
            <p className={cx('m-0', muted, small)}>
              Created for you when you signed up · {date(wallet.createdAt)}. Tape keeps this wallet’s key encrypted on its
              servers; it is never shown or sent to your browser.
            </p>
          </>
        ) : (
          !me.isError && (
            <p className={cx('m-0', muted)}>
              Your wallet isn’t ready yet.{' '}
              <button type="button" className="bg-transparent border-0 p-0 text-accent-text cursor-pointer underline" onClick={() => me.refetch()}>
                Try again
              </button>
            </p>
          )
        )}
      </section>

      <section className={cx(panel, 'flex flex-col gap-4')} aria-labelledby="acct-h">
        <div className="flex items-center gap-[10px] [&_h2]:text-[15px]">
          <h2 id="acct-h">Account</h2>
        </div>
        {me.isPending ? (
          <div className="block h-16 rounded-[10px] bg-surface-2 animate-shimmer motion-reduce:animate-none" aria-busy="true" />
        ) : (
          <dl className="grid grid-cols-1 gap-0 m-0 [&>div]:grid [&>div]:grid-cols-[140px_minmax(0,1fr)] [&>div]:items-center [&>div]:gap-3 [&>div]:py-[10px] [&>div]:border-t [&>div]:border-hair [&>div:first-child]:border-t-0 [&>div:first-child]:pt-0 [&_dt]:text-[12px] [&_dt]:text-fg-2 [&_dd]:m-0 [&_dd]:text-[14px] max-tablet:[&>div]:grid-cols-1 max-tablet:[&>div]:gap-1">
            {logins.length > 0 && (
              <div>
                <dt>Signed in with</dt>
                <dd className="flex flex-wrap gap-x-4 gap-y-1">
                  {logins.map((l) => (
                    <span key={l.key}>
                      {l.kind} {l.detail && <span className={muted}>{l.detail}</span>}
                    </span>
                  ))}
                </dd>
              </div>
            )}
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
