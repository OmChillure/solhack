import { PrivyProvider } from '@privy-io/react-auth'
import { toSolanaWalletConnectors } from '@privy-io/react-auth/solana'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { env } from '../env'
import { useTheme } from '../../lib/theme'
import { queryClient } from './queryClient'

// Created once at module scope: detects Phantom, Solflare, Backpack… via Wallet Standard.
const solanaConnectors = toSolanaWalletConnectors({ shouldAutoConnect: true })

export function AppProviders({ privyAppId, children }: { privyAppId: string; children: ReactNode }) {
  const { theme } = useTheme()
  return (
    <PrivyProvider
      appId={privyAppId}
      clientId={env.privyClientId}
      config={{
        loginMethods: ['wallet'],
        appearance: {
          theme,
          accentColor: '#C9A227',
          walletChainType: 'solana-only',
          showWalletLoginFirst: true,
          walletList: ['phantom', 'solflare', 'backpack', 'detected_solana_wallets', 'wallet_connect_qr_solana'],
          landingHeader: 'Connect a Solana wallet',
          loginMessage: 'Sign one message to prove you own the wallet. No transaction, no fees.',
        },
        externalWallets: { solana: { connectors: solanaConnectors } },
        embeddedWallets: { solana: { createOnLogin: 'off' }, ethereum: { createOnLogin: 'off' } },
        ...(env.walletConnectProjectId ? { walletConnectCloudProjectId: env.walletConnectProjectId } : {}),
      }}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </PrivyProvider>
  )
}
