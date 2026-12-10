import { usePrivy } from '@privy-io/react-auth'
import { useCreateWallet, useExportWallet } from '@privy-io/react-auth/solana'
import { useState } from 'react'
import { AssetIcon, CopyButton } from '../../components/ui/bits'
import { BackButton } from '../../components/ui/BackButton'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useMe } from '../../hooks/queries'
import { useTapeWallet } from '../../hooks/useTapeWallet'
import { timeAgo, usdPrice } from '../../lib/format'
import { usePortfolio } from '../portfolio/api'
import { badge, btn, cx, muted, note, panel, small } from '../../components/ui/styles'

const CLIENT_NAMES: Record<string, string> = {
  phantom: 'Phantom',
  solflare: 'Solflare',
  backpack: 'Backpack',
  wallet_connect: 'WalletConnect',
}
const clientName = (c?: string | null) =>
  !c ? 'Wallet' : (CLIENT_NAMES[c] ?? c.replace(/[_-]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()))

const date = (d: string | Date) => new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

/** Privy's errors from creating or exporting a wallet, in words. Closing the modal is not an error. */
const walletError = (e: unknown): string | null => {
  const msg = e instanceof Error ? e.message : String(e)
  if (/exited|closed|cancel/i.test(msg)) return null
  return msg || 'Something went wrong. Try again.'
}

/** Profile: the user's Tape wallet (a Privy embedded wallet; Tape never sees its key) and how they sign in. */
export function ProfileView({ onBack }: { onBack: () => void }) {
  const me = useMe()
  const { user, ready } = usePrivy()
  const wallet = useTapeWallet()
  const { exportWallet } = useExportWallet()
  const { createWallet } = useCreateWallet()
  const [busy, setBusy] = useState<'export' | 'create' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const u = me.data?.user
  const portfolio = usePortfolio()
  // Coins other than stocks, funds and cash: not counted in the portfolio, listed here.
  const crypto = (portfolio.data?.holdings ?? []).filter((h) => h.kind === 'crypto')

  const run = async (kind: 'export' | 'create', fn: () => Promise<unknown>) => {
    setBusy(kind)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(walletError(e))
    } finally {
      setBusy(null)
    }
  }

  // How this account signs in: read-only, from Privy. The embedded Tape wallet is not a sign-in method.
  const logins = (user?.linkedAccounts ?? []).flatMap((a) => {
    if (a.type === 'wallet' && a.chainType === 'solana' && a.address !== wallet?.address) return [{ key: `w:${a.address}`, kind: clientName(a.walletClientType), detail: short(a.address) }]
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

        {error && (
          <div data-note className={note('error')} role="alert">
            {error}
          </div>
        )}

        {!ready ? (
          <div className="block h-[52px] rounded-[10px] bg-surface-2 animate-shimmer motion-reduce:animate-none" aria-busy="true" />
        ) : wallet ? (
          <>
            <div className="flex flex-wrap items-center gap-2 py-[14px] px-4 rounded-[10px] border border-hair bg-surface-2 max-tablet:p-3">
              <span className="flex items-center gap-1 min-w-0">
                <a
                  href={`https://solscan.io/account/${wallet.address}`}
                  target="_blank"
                  rel="noreferrer"
                  title="View on Solscan"
                  className="min-w-0 font-mono text-[14px] text-fg no-underline [overflow-wrap:anywhere] underline-offset-4 decoration-hair-strong hover:underline hover:text-tape-ink max-tablet:text-[13px]"
                >
                  {wallet.address}
                </a>
                <CopyButton text={wallet.address} label="Copy address" />
              </span>
            </div>
            <p className={cx('m-0', muted, small)}>
              Created for you when you signed up{wallet.createdAt ? ` · ${date(wallet.createdAt)}` : ''}. Its key is secured by
              Privy; Tape never sees it.
            </p>
            <div className="grid gap-2 pt-4 border-t border-hair">
              <h3 className="text-[14px] font-semibold">Export private key</h3>
              <p className={cx('m-0 max-w-[64ch]', muted, small)}>
                Use it to open this wallet in Phantom, Solflare or Backpack. Anyone with the key controls the funds, and no one can
                undo a transfer: never share it, and never paste it into a website. Privy shows it in a secure window that Tape
                can’t read.
              </p>
              <button
                type="button"
                className={cx(btn('ghost', 'sm'), 'justify-self-start')}
                onClick={() => run('export', () => exportWallet({ address: wallet.address }))}
                disabled={busy !== null}
              >
                {busy === 'export' ? 'Opening…' : 'Export private key'}
              </button>
            </div>
          </>
        ) : (
          <div className="grid gap-3 justify-items-start">
            <p className={cx('m-0', muted)}>
              You don’t have a Tape wallet yet. It’s a Solana wallet secured by Privy, which you can export any time.
            </p>
            <button type="button" className={btn('solid', 'sm')} onClick={() => run('create', () => createWallet())} disabled={busy !== null}>
              {busy === 'create' ? 'Creating…' : 'Create my Tape wallet'}
            </button>
          </div>
        )}
      </section>

      {wallet && (
        <section className={cx(panel, 'flex flex-col gap-3')} aria-labelledby="crypto-h">
          <div className="grid gap-1 [&_h2]:text-[15px]">
            <h2 id="crypto-h">Crypto in this wallet</h2>
            <p className={cx('m-0', muted, small)}>Not counted in your portfolio. Keep a little SOL here: it pays network fees and new token accounts.</p>
          </div>
          {portfolio.isPending ? (
            <div className="block h-12 rounded-[10px] bg-surface-2 animate-shimmer motion-reduce:animate-none" aria-busy="true" />
          ) : portfolio.isError ? (
            <ErrorNote error={portfolio.error} what="Your balances" onRetry={() => portfolio.refetch()} />
          ) : crypto.length ? (
            <ul className="m-0 p-0 list-none">
              {crypto.map((h) => (
                <li key={h.mint} className="flex items-center gap-3 py-[10px] border-t border-hair first:border-t-0">
                  <AssetIcon src={h.icon} name={h.name} size={28} />
                  <span className="grid flex-1 min-w-0">
                    <span className="text-[14px] font-medium truncate">{h.name}</span>
                    <span className="text-[12px] text-fg-3 tabular-nums">
                      {h.amount.toLocaleString('en-US', { maximumFractionDigits: 6 })} {h.symbol}
                    </span>
                  </span>
                  <span className="text-[14px] font-semibold tabular-nums">{usdPrice(h.value)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={cx('m-0', muted, small)}>None.</p>
          )}
        </section>
      )}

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
