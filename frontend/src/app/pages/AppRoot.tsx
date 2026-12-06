import { ConnectProvider } from '../hooks/useConnect'
import { DashboardPage } from './DashboardPage'

/**
 * No login wall: the asset list is public. Everything else is wrapped in
 * <ConnectGate>, and the top bar carries the "Connect wallet" button.
 */
export function AppRoot() {
  return (
    <ConnectProvider>
      <DashboardPage />
    </ConnectProvider>
  )
}
