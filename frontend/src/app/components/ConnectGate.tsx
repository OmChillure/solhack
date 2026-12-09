import type { ReactNode } from 'react'
import { useConnect } from '../hooks/useConnect'
import { btn, cx, note, panel } from './ui/styles'

/** Renders its children only when signed in; otherwise asks to sign in. */
export function ConnectGate({ what, children }: { what: string; children: ReactNode }) {
  const { ready, authenticated, connect } = useConnect()
  if (authenticated) return <>{children}</>

  return (
    <section className={cx(panel, 'grid justify-items-start gap-[14px]')} aria-labelledby="gate-h">
      <span className="grid place-items-center w-10 h-10 rounded-[999px] text-accent-text bg-[rgba(61,123,240,0.1)]" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
          <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
        </svg>
      </span>
      <h2 id="gate-h" className="text-[clamp(20px,2.4vw,26px)] leading-[1.15] tracking-[-0.015em] font-semibold">Sign in to see {what}</h2>
      <p className="max-w-[64ch] text-fg-2">
        Funds, assets and your watchlist are open to everyone. Asset pages, your portfolio and your profile need an account.
        Sign in with Google, X or a Solana wallet; a Tape wallet is created for you the first time.
      </p>
      <button type="button" className={btn('solid')} onClick={connect} disabled={!ready}>
        Sign in
      </button>
    </section>
  )
}

/** Privy's error from the last connect attempt, shown once under the top bar. */
export function ConnectError() {
  const { error } = useConnect()
  if (!error) return null
  return (
    <div data-note className={note('error')} role="alert">
      <b>Sign-in failed</b> ({error}). Check that Google, X and Solana wallet login are enabled for this app in the Privy
      dashboard (Authentication → Socials, and Wallets → Solana), then try again.
    </div>
  )
}
