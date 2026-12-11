import { useEmbeddedSolanaWallet, usePrivy } from '@privy-io/expo'
import { useCallback } from 'react'

export interface TapeWallet {
  address: string
  /** When Privy created it; null if Privy doesn't say. */
  createdAt: Date | null
}

/**
 * The user's Tape wallet: their Privy embedded Solana wallet, the same one the website uses.
 * Privy secures the key; Tape's server only ever sees the address. Null while signed out or
 * until Privy has created it.
 */
export function useTapeWallet(): TapeWallet | null {
  const { user } = usePrivy()
  for (const a of user?.linked_accounts ?? []) {
    if (a.type === 'wallet' && a.chain_type === 'solana' && a.connector_type === 'embedded') {
      return { address: a.address, createdAt: a.first_verified_at ? new Date(a.first_verified_at * 1000) : null }
    }
  }
  return null
}

/** Signs with the Tape wallet. `ready` once Privy has loaded it; `sign` takes and returns raw transaction bytes. */
export function useTapeSigner() {
  const owner = useTapeWallet()?.address ?? null
  const embedded = useEmbeddedSolanaWallet()
  const wallet = embedded.wallets?.find((w) => w.address === owner)
  const sign = useCallback(
    async (transaction: Uint8Array): Promise<Uint8Array> => {
      if (!wallet) throw new Error('Your Tape wallet is still loading. Try again in a moment.')
      const provider = await wallet.getProvider()
      const { signedTransaction } = await provider.request({ method: 'signTransaction', params: { transaction } })
      return signedTransaction
    },
    [wallet],
  )
  return { ready: !!wallet, sign, create: embedded.create }
}
