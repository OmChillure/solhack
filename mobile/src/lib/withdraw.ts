import {
  address,
  type Address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createTransactionMessage,
  getTransactionEncoder,
  isAddress,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstructionAsync, getTransferCheckedInstruction } from '@solana-program/token'
import { NATIVE_SOL, rpc, SOL_MINT } from './solana'

export type AddressCheck = { ok: true } | { ok: false; reason: string }

/** Is this a Solana wallet address? Says why not in words, and catches the usual mix-ups. */
export function checkSolanaAddress(text: string, self?: string | null): AddressCheck {
  const v = text.trim()
  if (!v) return { ok: false, reason: '' }
  if (/^0x[0-9a-fA-F]{40}$/.test(v)) return { ok: false, reason: 'That’s an Ethereum-style address. Withdrawals go to Solana addresses only.' }
  if (/^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(v) && !isAddress(v)) return { ok: false, reason: 'That looks like a Bitcoin address. Withdrawals go to Solana addresses only.' }
  if (!isAddress(v)) return { ok: false, reason: 'Not a valid Solana address.' }
  if (self && v === self) return { ok: false, reason: 'That’s your Tape wallet. Pick a different address.' }
  return { ok: true }
}

/** What a transfer needs from Solana: read before a wallet is opened, so nothing waits on the network while it's on screen. */
export interface TransferPrep {
  blockhash: Awaited<ReturnType<ReturnType<typeof rpc.getLatestBlockhash>['send']>>['value']
  /** The mint's token program (classic or Token-2022); absent for SOL. */
  tokenProgram?: Address
  /** The slot the blockhash was read at: wallets that send the transaction (Phantom) require it. */
  slot: number
}

export async function prepareTransfer(mint: string): Promise<TransferPrep> {
  const [{ value: blockhash, context }, info] = await Promise.all([
    rpc.getLatestBlockhash().send(),
    mint === SOL_MINT || mint === NATIVE_SOL ? Promise.resolve(null) : rpc.getAccountInfo(address(mint), { encoding: 'base64' }).send(),
  ])
  if (info && !info.value) throw new Error('Could not read this token on Solana.')
  return { blockhash, tokenProgram: info?.value?.owner, slot: Number(context.slot) }
}

/**
 * An unsigned transaction moving `amount` (raw units) of `mint` from `owner` to `to`, encoded for
 * the wallet to sign and send. SOL is a plain transfer; a token goes from the owner's token
 * account to the recipient's, which is created first if it doesn't exist (the owner pays its
 * rent). With `prep` it makes no network calls.
 */
export async function buildWithdrawTx({ owner, to, mint, amount, decimals, prep }: { owner: string; to: string; mint: string; amount: bigint; decimals: number; prep?: TransferPrep }): Promise<Uint8Array> {
  const { blockhash, tokenProgram } = prep ?? (await prepareTransfer(mint))
  const signer = createNoopSigner(address(owner))
  const dest = address(to)

  let instructions
  if (mint === SOL_MINT || mint === NATIVE_SOL) {
    instructions = [getTransferSolInstruction({ source: signer, destination: dest, amount })]
  } else {
    const mintAddr = address(mint)
    const program = tokenProgram!
    const [source] = await findAssociatedTokenPda({ owner: address(owner), mint: mintAddr, tokenProgram: program })
    const [destination] = await findAssociatedTokenPda({ owner: dest, mint: mintAddr, tokenProgram: program })
    instructions = [
      await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: signer, owner: dest, mint: mintAddr, tokenProgram: program }),
      getTransferCheckedInstruction({ source, mint: mintAddr, destination, authority: signer, amount, decimals }, { programAddress: program }),
    ]
  }

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  return new Uint8Array(getTransactionEncoder().encode(compileTransaction(message)))
}
