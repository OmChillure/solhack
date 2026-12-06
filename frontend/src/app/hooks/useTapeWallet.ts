import { usePrivy } from '@privy-io/react-auth'

export interface TapeWallet {
  address: string
  /** When Privy created it; null if Privy doesn't say. */
  createdAt: Date | null
}

/**
 * The user's Tape wallet: their Privy embedded Solana wallet, created at sign-up.
 * Privy secures the key; Tape's server only ever sees the address. Null while signed out
 * or until Privy has created it.
 */
export function useTapeWallet(): TapeWallet | null {
  const { user } = usePrivy()
  for (const a of user?.linkedAccounts ?? []) {
    if (a.type === 'wallet' && a.chainType === 'solana' && (a.walletClientType === 'privy' || a.walletClientType === 'privy-v2')) {
      return { address: a.address, createdAt: a.firstVerifiedAt ?? null }
    }
  }
  return null
}
