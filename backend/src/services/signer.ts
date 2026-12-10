import { PrivyClient } from "@privy-io/node";

/**
 * Tape's own signer on users' Tape wallets, for automatic fund rebalancing. A user adds it to their
 * Privy embedded wallet once (in the browser, with `addSigners`); after that this server can sign
 * that wallet's swaps with the authorization key, without the user online. Users can remove it in
 * the app at any time.
 */
export interface WalletSigner {
  /** The key quorum id the browser adds as a signer. */
  signerId: string;
  /** Privy's id for the wallet at this address when Tape's signer is on it, else null. */
  walletIdFor(address: string): Promise<string | null>;
  /** Signs a base64 transaction for the wallet; returns the signed transaction, base64. */
  signTransaction(walletId: string, transaction: string): Promise<string>;
}

export function createPrivySigner(opts: { appId: string; appSecret: string; signerId: string; privateKey: string }): WalletSigner {
  const privy = new PrivyClient({ appId: opts.appId, appSecret: opts.appSecret });
  const auth = { authorization_private_keys: [opts.privateKey] };

  return {
    signerId: opts.signerId,

    async walletIdFor(address) {
      for await (const w of privy.wallets().list({ address, chain_type: "solana" })) {
        if (w.address !== address) continue;
        return w.additional_signers?.some((s) => s.signer_id === opts.signerId) ? w.id : null;
      }
      return null;
    },

    async signTransaction(walletId, transaction) {
      const res = await privy.wallets().solana().signTransaction(walletId, { transaction, authorization_context: auth });
      return res.signed_transaction;
    },
  };
}
