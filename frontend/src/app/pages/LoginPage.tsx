import { useLogin } from '@privy-io/react-auth'
import { useState } from 'react'
import { Attribution } from '../components/ui/bits'

export function LoginPage() {
  const [error, setError] = useState<string | null>(null)
  const { login } = useLogin({
    onComplete: () => setError(null),
    // Surface Privy's error code instead of failing silently ("exited_auth_flow" = user closed the modal).
    onError: (code) => setError(String(code) === 'exited_auth_flow' ? null : String(code)),
  })
  return (
    <main className="login">
      <div className="login__glow" aria-hidden="true" />
      <a className="login__brand" href="/">
        <span className="brand-mark" aria-hidden="true" /> Umbra
      </a>
      <div className="login__card">
        <p className="eyebrow">Tokenized real-world assets</p>
        <h1>Every tokenized stock, ETF and commodity in one place.</h1>
        <p className="muted">
          Prices, issuers, chains and live Solana liquidity for over 1,000 tokenized assets. Connect a Solana wallet to
          continue.
        </p>
        <button type="button" className="btn btn--solid btn--lg" onClick={() => login()}>
          Connect wallet
        </button>
        {error && (
          <div className="note note--error" role="alert">
            <b>Wallet login failed</b> ({error}). Check that Solana wallet login is enabled for this app in the Privy
            dashboard (Authentication → Wallets → Solana), then try again.
          </div>
        )}
        <ul className="login__wallets" aria-label="Supported wallets">
          <li>Phantom</li>
          <li>Solflare</li>
          <li>Backpack</li>
          <li>WalletConnect</li>
        </ul>
        <p className="muted small">You sign one message to prove you own the wallet. No transaction and no fees.</p>
      </div>
      <footer className="login__foot">
        <Attribution />
      </footer>
    </main>
  )
}
