import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol'
import { base64FromUint8Array, base64ToBase58, base64ToUint8Array, utf8ToUint8Array } from '@solana-mobile/mobile-wallet-adapter-protocol/encoding'
import { env } from '../env'

/**
 * Opens the phone's Solana wallet (Seed Vault on Seeker, or Phantom, Solflare…) through Mobile
 * Wallet Adapter, and has it sign the message `messageFor` writes for its address. It only proves
 * who the user is: no transaction is requested.
 */
export async function signInWithWallet(messageFor: (address: string) => Promise<string>): Promise<{ message: string; signature: string }> {
  return await transact(async (wallet) => {
    const { accounts } = await wallet.authorize({ chain: 'solana:mainnet', identity: { name: 'Tape', uri: env.siteUrl, icon: 'apple-touch-icon.png' } })
    const account = accounts[0]
    if (!account) throw new Error('The wallet shared no account.')
    const message = await messageFor(base64ToBase58(account.address))
    const { signed_payloads } = await wallet.signMessages({ addresses: [account.address], payloads: [base64FromUint8Array(utf8ToUint8Array(message))] })
    // A signed payload is the message followed by its 64-byte signature.
    return { message, signature: base64FromUint8Array(base64ToUint8Array(signed_payloads[0]!).slice(-64)) }
  })
}

export function walletSignInError(err: unknown): string | null {
  const code = String((err as { code?: unknown } | null)?.code ?? '')
  const msg = err instanceof Error ? err.message : String(err)
  if (/WALLET_NOT_FOUND|no installed wallet|not found/i.test(`${code} ${msg}`)) return 'No Solana wallet found on this phone. Set up Seed Vault, or install Phantom or Solflare.'
  if (/CancellationException|cancel|declined|denied|ERROR_SESSION_CLOSED|authorization request failed/i.test(`${code} ${msg}`)) return null
  return msg || 'The wallet could not sign you in.'
}
