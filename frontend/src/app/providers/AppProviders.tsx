import { PrivyProvider } from '@privy-io/react-auth'
import { toSolanaWalletConnectors } from '@privy-io/react-auth/solana'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { env } from '../env'
import { useTheme } from '../../lib/theme'
import { rpc, rpcSubscriptions } from '../lib/solana'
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
        // Sign in with Google, X or a Solana wallet. Every user also gets a Privy embedded Solana wallet: their Tape wallet.
        loginMethods: ['google', 'twitter', 'wallet'],
        appearance: {
          theme,
          accentColor: '#C9A227',
          walletChainType: 'solana-only',
          // Google and X as buttons on the first screen; wallets behind "Continue with a wallet".
          showWalletLoginFirst: false,
          walletList: ['phantom', 'solflare', 'backpack', 'detected_solana_wallets', 'wallet_connect_qr_solana'],
          landingHeader: 'Sign in to Tape',
          loginMessage: 'Use Google, X or a Solana wallet. Your Tape wallet is created on first sign-in.',
        },
        externalWallets: { solana: { connectors: solanaConnectors } },
        embeddedWallets: { solana: { createOnLogin: 'all-users' }, ethereum: { createOnLogin: 'off' } },
        // Where the Tape wallet sends its transactions (swaps).
        solana: { rpcs: { 'solana:mainnet': { rpc, rpcSubscriptions, blockExplorerUrl: 'https://solscan.io' } } },
        ...(env.walletConnectProjectId ? { walletConnectCloudProjectId: env.walletConnectProjectId } : {}),
      }}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </PrivyProvider>
  )
}
