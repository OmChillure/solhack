import AsyncStorage from '@react-native-async-storage/async-storage'
import { createSiwsMessage } from '@privy-io/js-sdk-core'
import * as Application from 'expo-application'
import { transact, type MobileWallet } from '@solana-mobile/mobile-wallet-adapter-protocol'
import { base64FromUint8Array, base64ToBase58, base64ToUint8Array, utf8ToUint8Array } from '@solana-mobile/mobile-wallet-adapter-protocol/encoding'
import { Platform } from 'react-native'
import { env } from '../env'
import { bytesToBase64, USDC_MINT } from './solana'
import { buildWithdrawTx, prepareTransfer } from './withdraw'

/** A Solana Mobile phone (Seeker, or the older Saga), whose wallet is its Seed Vault. */
export const isSeeker = (() => {
  if (Platform.OS !== 'android') return false
  const k = Platform.constants as { Brand?: string; Manufacturer?: string; Model?: string }
  return /seeker|saga/i.test(k.Model ?? '') || /solana/i.test(`${k.Brand ?? ''} ${k.Manufacturer ?? ''}`)
})()

/** What to call the phone's wallet in buttons and sentences. */
export const WALLET_NAME = isSeeker ? 'Seed Vault' : 'your wallet'
export const WALLET_TITLE = isSeeker ? 'Seed Vault' : 'Solana wallet'

const IDENTITY = { name: 'Tape', uri: env.siteUrl, icon: 'apple-touch-icon.png' }
const AUTH_KEY = 'tape:mwa-auth'

/**
 * Asks the wallet to share an account. A token from an earlier approval is offered first so the
 * wallet can skip its connect screen; if the wallet no longer accepts it, it asks afresh.
 */
async function authorize(wallet: MobileWallet): Promise<{ address: string; raw: string }> {
  // A token from the wallet's last approval: it lets the wallet skip its connect screen.
  const token = (await AsyncStorage.getItem(AUTH_KEY).catch(() => null)) ?? undefined
  let result
  try {
    result = await wallet.authorize({ chain: 'solana:mainnet', identity: IDENTITY, auth_token: token })
  } catch (err) {
    if (!token || walletError(err) === null) throw err
    await AsyncStorage.removeItem(AUTH_KEY).catch(() => {})
    result = await wallet.authorize({ chain: 'solana:mainnet', identity: IDENTITY })
  }
  const account = result.accounts[0]
  if (!account) throw new Error('The wallet shared no Solana account. Pick one with a Solana address and try again.')
  await AsyncStorage.setItem(AUTH_KEY, result.auth_token).catch(() => {})
  return { address: base64ToBase58(account.address), raw: account.address }
}

/**
 * The Sign-In With Solana message for `address`, built from a nonce asked of Privy with one plain
 * request. Unlike Privy's own `generateMessage`, it does none of the client's session work first,
 * so it can run while the wallet is on screen and Tape is in the background. Gives up after a few
 * seconds rather than hold the wallet open.
 */
async function quickSiwsMessage(address: string): Promise<string> {
  if (!env.privyAppId) throw new Error('Privy is not configured.')
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json', 'privy-app-id': env.privyAppId }
  if (env.privyClientId) headers['privy-client-id'] = env.privyClientId
  if (Application.applicationId) headers['x-native-app-identifier'] = Application.applicationId
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 8000)
  const res = await fetch('https://auth.privy.io/api/v1/siws/init', { method: 'POST', headers, body: JSON.stringify({ address }), signal: abort.signal }).finally(() => clearTimeout(timer))
  if (!res.ok) throw new Error(`Privy answered ${res.status}`)
  const { nonce } = (await res.json()) as { nonce: string }
  const site = new URL(env.siteUrl)
  return createSiwsMessage({ address, nonce, domain: site.host, uri: env.siteUrl })
}

const signText = async (wallet: MobileWallet, raw: string, message: string) => {
  const { signed_payloads } = await wallet.signMessages({ addresses: [raw], payloads: [base64FromUint8Array(utf8ToUint8Array(message))] })
  // A signed payload is the message followed by its 64-byte signature.
  return { message, signature: base64FromUint8Array(base64ToUint8Array(signed_payloads[0]!).slice(-64)) }
}

/**
 * Opens the phone's Solana wallet (Seed Vault on Seeker, or Phantom, Solflare…) through Mobile
 * Wallet Adapter: the user connects, then signs a Sign-In With Solana message, in one visit to the
 * wallet, and is brought back to Tape. It only proves who the user is: no transaction is requested.
 *
 * Should the quick message request fail, the wallet hands back after connecting, Tape asks Privy
 * for the message itself (`messageFor`, in the foreground), and the wallet opens again to sign.
 */
export async function signInWithWallet(messageFor: (address: string) => Promise<string>): Promise<{ message: string; signature: string }> {
  const first = await transact(async (wallet) => {
    const account = await authorize(wallet)
    const message = await quickSiwsMessage(account.address).catch(() => null)
    return message ? await signText(wallet, account.raw, message) : account
  })
  if ('signature' in first) return first

  const message = await messageFor(first.address)
  return await transact(async (wallet) => {
    const account = await authorize(wallet)
    if (account.address !== first.address) throw new Error('The wallet switched accounts midway. Try again.')
    return await signText(wallet, account.raw, message)
  })
}

/**
 * Moves `amount` USDC (smallest units) from the phone's wallet to the Tape wallet `to`, from
 * whichever account the user picks there (the one they signed in with, unless they switch). The
 * wallet shows the transfer and the user approves it there; it then sends it. Everything it needs
 * from Solana is read before the wallet opens. Returns the transaction id.
 */
export async function depositFromWallet({ to, amount }: { to: string; amount: bigint }): Promise<{ signature: string; from: string }> {
  const prep = await prepareTransfer(USDC_MINT)
  return await transact(async (wallet) => {
    const { address: from } = await authorize(wallet)
    if (from === to) throw new Error('That is your Tape wallet. Pick a different account in your wallet.')
    const tx = await buildWithdrawTx({ owner: from, to, mint: USDC_MINT, amount, decimals: 6, prep })
    const { signatures } = await wallet.signAndSendTransactions({ payloads: [bytesToBase64(tx)], options: { min_context_slot: prep.slot } })
    if (!signatures[0]) throw new Error('The wallet did not send the transfer.')
    return { signature: base64ToBase58(signatures[0]), from }
  })
}

/**
 * Has the phone's wallet approve an action by signing `text`, which it shows the user. Nothing is
 * sent from the wallet: this is the user saying yes on Seed Vault before Tape moves their money.
 */
export async function approveWithWallet(text: string): Promise<void> {
  await transact(async (wallet) => {
    const { raw } = await authorize(wallet)
    await wallet.signMessages({ addresses: [raw], payloads: [base64FromUint8Array(utf8ToUint8Array(text))] })
  })
}

/** Words for a wallet error, or null when the user just backed out. */
export function walletError(err: unknown): string | null {
  const code = String((err as { code?: unknown } | null)?.code ?? '')
  const msg = err instanceof Error ? err.message : String(err)
  if (/WALLET_NOT_FOUND|no installed wallet|not found/i.test(`${code} ${msg}`)) return 'No Solana wallet found on this phone. Set up Seed Vault, or install Phantom or Solflare.'
  if (/CancellationException|cancel|declined|denied|ERROR_SESSION_CLOSED|authorization request failed|NOT_SIGNED|rejected/i.test(`${code} ${msg}`)) return null
  if (/ERROR_SESSION_TIMEOUT|timed? ?out/i.test(`${code} ${msg}`)) return 'The wallet took too long to open. Try again, and pick it quickly if the phone asks which app to use.'
  return msg || 'The wallet could not finish this.'
}
