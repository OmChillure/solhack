import {
  address,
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

/**
 * An unsigned transaction moving `amount` (raw units) of `mint` from `owner` to `to`, encoded for
 * the wallet to sign and send. SOL is a plain transfer; a token goes from the owner's token
 * account to the recipient's, which is created first if it doesn't exist (the owner pays its
 * rent). The token program (classic or Token-2022) is read from the mint.
 */
export async function buildWithdrawTx({ owner, to, mint, amount, decimals }: { owner: string; to: string; mint: string; amount: bigint; decimals: number }): Promise<Uint8Array> {
  const signer = createNoopSigner(address(owner))
  const dest = address(to)

  let instructions
  if (mint === SOL_MINT || mint === NATIVE_SOL) {
    instructions = [getTransferSolInstruction({ source: signer, destination: dest, amount })]
  } else {
    const mintAddr = address(mint)
    const info = await rpc.getAccountInfo(mintAddr, { encoding: 'base64' }).send()
    if (!info.value) throw new Error('Could not read this token on Solana.')
    const tokenProgram = info.value.owner
    const [source] = await findAssociatedTokenPda({ owner: address(owner), mint: mintAddr, tokenProgram })
    const [destination] = await findAssociatedTokenPda({ owner: dest, mint: mintAddr, tokenProgram })
    instructions = [
      await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: signer, owner: dest, mint: mintAddr, tokenProgram }),
      getTransferCheckedInstruction({ source, mint: mintAddr, destination, authority: signer, amount, decimals }, { programAddress: tokenProgram }),
    ]
  }

  const { value: blockhash } = await rpc.getLatestBlockhash().send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  return new Uint8Array(getTransactionEncoder().encode(compileTransaction(message)))
}
