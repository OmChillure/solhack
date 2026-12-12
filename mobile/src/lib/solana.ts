import { address, createSolanaRpc, signature as asSignature, getBase58Decoder, getBase64Decoder, getBase64Encoder, isSolanaError, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR, type Base64EncodedWireTransaction } from '@solana/kit'
import { env } from '../env'

/** Mainnet RPC. The public endpoint is rate-limited; set EXPO_PUBLIC_SOLANA_RPC_URL for real use. */
export const RPC_URL = env.solanaRpcUrl ?? 'https://api.mainnet-beta.solana.com'
export const rpc = createSolanaRpc(RPC_URL)

/** SOL, as Jupiter names it (the wrapped-SOL mint; Jupiter wraps and unwraps native SOL itself). */
export const SOL_MINT = 'So11111111111111111111111111111111111111112'
/** Native SOL in a balance list (the System Program address), as the backend's portfolio expects. */
export const NATIVE_SOL = '11111111111111111111111111111111'
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'
/** Dollar stablecoins: an amount in these reads as dollars. */
export const STABLE_MINTS = new Set<string>([USDC_MINT, USDT_MINT])

/** What the user can pay with when buying, or receive when selling. */
export const QUOTE_ASSETS = [
  { mint: USDC_MINT, symbol: 'USDC', decimals: 6 },
  { mint: USDT_MINT, symbol: 'USDT', decimals: 6 },
  { mint: SOL_MINT, symbol: 'SOL', decimals: 9 },
] as const

export type QuoteAsset = (typeof QUOTE_ASSETS)[number]

/** Ondo tokens: their mints are ground to end in "ondo", and the issuer name says so too. */
const isOndo = (mint: string, issuer?: string) => mint.endsWith('ondo') || /\bondo\b/i.test(issuer ?? '')

/** What a token can be traded against: Jupiter only swaps Ondo tokens with USDC. */
export const quoteAssetsFor = (mint: string, issuer?: string): readonly QuoteAsset[] =>
  isOndo(mint, issuer) ? QUOTE_ASSETS.filter((a) => a.mint === USDC_MINT) : QUOTE_ASSETS

/** SOL kept back on "Max" so the wallet can still pay network fees and rent. */
export const SOL_FEE_RESERVE = 10_000_000n // 0.01 SOL

/** What can be spent of a balance: all of a token, SOL minus the fee reserve. */
export const spendable = (balance: bigint, isSol: boolean) => (!isSol ? balance : balance > SOL_FEE_RESERVE ? balance - SOL_FEE_RESERVE : 0n)

/** A re-fetched quote may be signed only if it still gives at least 99% of what the user was shown. */
export const stillGood = (shown: string, fresh: string) => BigInt(fresh) * 100n >= BigInt(shown) * 99n

export interface Balance {
  /** Smallest units. */
  amount: bigint
  decimals: number
}

interface ParsedTokenAccount {
  account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string; decimals: number } } } } }
}

const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'] as const

/** One balance of a wallet: SOL (as the native-SOL address) or a token, in smallest units. */
export interface WalletBalance {
  mint: string
  amount: string
  decimals: number
}

/**
 * Everything `owner` holds, read straight from Solana at "confirmed", so a trade shows within a
 * second or two: SOL plus every SPL and Token-2022 account, summed by mint, zero balances left out.
 */
export async function getWalletBalances(owner: string): Promise<WalletBalance[]> {
  const who = address(owner)
  const [sol, ...programs] = await Promise.all([
    rpc.getBalance(who, { commitment: 'confirmed' }).send(),
    ...TOKEN_PROGRAMS.map((p) => rpc.getTokenAccountsByOwner(who, { programId: address(p) }, { encoding: 'jsonParsed', commitment: 'confirmed' }).send()),
  ])
  const byMint = new Map<string, WalletBalance>()
  for (const { value } of programs) {
    for (const a of value as unknown as ParsedTokenAccount[]) {
      const { mint, tokenAmount } = a.account.data.parsed.info
      const prev = byMint.get(mint)
      byMint.set(mint, { mint, decimals: tokenAmount.decimals, amount: (BigInt(prev?.amount ?? '0') + BigInt(tokenAmount.amount)).toString() })
    }
  }
  const out = [...byMint.values()].filter((b) => b.amount !== '0')
  if (sol.value > 0n) out.push({ mint: NATIVE_SOL, amount: sol.value.toString(), decimals: 9 })
  return out
}

/** SOL or any SPL / Token-2022 balance of `owner`. A mint the wallet has never held reads as null. */
export async function getBalance(owner: string, mint: string): Promise<Balance | null> {
  if (mint === SOL_MINT || mint === NATIVE_SOL) {
    const { value } = await rpc.getBalance(address(owner)).send()
    return { amount: value, decimals: 9 }
  }
  const { value } = await rpc.getTokenAccountsByOwner(address(owner), { mint: address(mint) }, { encoding: 'jsonParsed' }).send()
  const accounts = value as unknown as ParsedTokenAccount[]
  if (!accounts.length) return null
  const decimals = accounts[0]!.account.data.parsed.info.tokenAmount.decimals
  const amount = accounts.reduce((s, a) => s + BigInt(a.account.data.parsed.info.tokenAmount.amount), 0n)
  return { amount, decimals }
}

/**
 * Token-2022 "Scaled UI Amount": wallets show raw ÷ 10^decimals × a multiplier set on the mint.
 * xStocks and Backpack use it to pay dividends (≈1.02), Ondo to apply splits (NFLXon ×10).
 * Kept as a fraction so amounts convert exactly.
 */
export interface Scale {
  num: bigint
  den: bigint
}
export const UNSCALED: Scale = { num: 1n, den: 1n }

/** "10.04" → 1004/100. Anything unreadable or zero → unscaled. */
export function parseScale(text: string): Scale {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(text.trim())
  if (!m) return UNSCALED
  const frac = m[2] ?? ''
  const num = BigInt(m[1] + frac)
  return num > 0n ? { num, den: 10n ** BigInt(frac.length) } : UNSCALED
}

/** The multiplier as a number, for prices. */
export const scaleFactor = (s: Scale) => Number(s.num) / Number(s.den)
/** Raw units → the amount a wallet shows, in the same smallest units. */
export const scaleUp = (raw: bigint | string, s: Scale) => (BigInt(raw) * s.num) / s.den
/** Shown amount → raw units, rounded down so a sale never asks for more than is held. */
export const scaleDown = (shown: bigint, s: Scale) => (shown * s.den) / s.num

interface ParsedMint {
  parsed?: {
    info?: {
      extensions?: { extension: string; state?: { multiplier?: string | number; newMultiplier?: string | number; newMultiplierEffectiveTimestamp?: string | number } }[]
    }
  }
}

/** The mint's live multiplier (a scheduled new one counts once its time has come); 1 for SOL and plain tokens. */
export async function getScale(mint: string): Promise<Scale> {
  if (mint === SOL_MINT || mint === NATIVE_SOL) return UNSCALED
  const { value } = await rpc.getAccountInfo(address(mint), { encoding: 'jsonParsed' }).send()
  const cfg = (value?.data as ParsedMint | undefined)?.parsed?.info?.extensions?.find((e) => e.extension === 'scaledUiAmountConfig')?.state
  if (!cfg) return UNSCALED
  const switched = cfg.newMultiplier != null && Date.now() / 1000 >= Number(cfg.newMultiplierEffectiveTimestamp ?? Infinity)
  return parseScale(String((switched ? cfg.newMultiplier : cfg.multiplier) ?? '1'))
}

/** "1.5" with 6 decimals → 1500000n. Null if it isn't a positive number or has too many decimals. */
export function toUnits(text: string, decimals: number): bigint | null {
  const m = /^(\d*)(?:\.(\d*))?$/.exec(text.trim())
  if (!m || (!m[1] && !m[2])) return null
  const frac = m[2] ?? ''
  if (frac.length > decimals) return null
  const units = BigInt((m[1] || '0') + frac.padEnd(decimals, '0'))
  return units > 0n ? units : null
}

/** 1500000n with 6 decimals → "1.5". */
export function fromUnits(units: bigint | string, decimals: number): string {
  const v = typeof units === 'bigint' ? units : BigInt(units)
  const s = v.toString().padStart(decimals + 1, '0')
  const whole = s.slice(0, s.length - decimals)
  const frac = s.slice(s.length - decimals).replace(/0+$/, '')
  return frac ? `${whole}.${frac}` : whole
}

/** For display: at most 6 significant digits. */
export const shortUnits = (units: bigint | string, decimals: number) =>
  Number(fromUnits(units, decimals)).toLocaleString('en-US', { maximumSignificantDigits: 6 })

export const base64ToBytes = (b64: string) => new Uint8Array(getBase64Encoder().encode(b64))
export const bytesToBase64 = (bytes: Uint8Array) => getBase64Decoder().decode(bytes)
export const solscanTx = (sig: string) => `https://solscan.io/tx/${sig}`

/** The connection dropped mid-send: the transaction may have landed anyway, so it must not be blindly repeated. */
export class MaybeSentError extends Error {
  constructor(readonly signature: string) {
    super('The connection dropped while sending, so it may have gone through. Check Solscan before you try again.')
  }
}

/** Sends a signed transaction to Solana and returns its id. */
export async function sendSigned(signed: Uint8Array): Promise<string> {
  // A transaction starts with its signature count (one byte), then the fee payer's signature: its id.
  const id = getBase58Decoder().decode(signed.slice(1, 65))
  try {
    return await rpc.sendTransaction(bytesToBase64(signed) as Base64EncodedWireTransaction, { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
  } catch (err) {
    const refused = isSolanaError(err) && !(isSolanaError(err, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR) && err.context.statusCode >= 500)
    throw refused ? err : new MaybeSentError(id)
  }
}

/** Waits up to 30 seconds for Solana to confirm. "unknown" is not a failure: it may still land. */
export async function waitForConfirmation(sig: string): Promise<'confirmed' | 'failed' | 'unknown'> {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1500))
    try {
      const s = (await rpc.getSignatureStatuses([asSignature(sig)]).send()).value[0]
      if (s?.err) return 'failed'
      if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') return 'confirmed'
    } catch {
      /* a busy RPC: ask again */
    }
  }
  return 'unknown'
}
