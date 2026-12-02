import { usePrivy } from '@privy-io/react-auth'
import { DashboardPage } from './DashboardPage'
import { LoginPage } from './LoginPage'

/** Auth gate: Privy decides whether we show the wallet login or the dashboard. */
export function AppRoot() {
  const { ready, authenticated } = usePrivy()
  if (!ready)
    return (
      <div className="splash" aria-busy="true">
        <span className="brand-mark" aria-hidden="true" />
        <span className="muted">Loading…</span>
      </div>
    )
  return authenticated ? <DashboardPage /> : <LoginPage />
}
