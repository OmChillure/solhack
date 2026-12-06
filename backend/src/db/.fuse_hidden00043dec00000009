import { and, eq } from "drizzle-orm";
import type { Database } from "./client";
import { platformWallets, type PlatformWallet } from "./schema";
import type { WalletVault } from "../services/wallet-vault";

/** Only these fields ever leave the server: never the ciphertext, IVs or wrapped key. */
export const publicWallet = (w: PlatformWallet) => ({
  address: w.address,
  chain: w.chain,
  createdAt: w.createdAt,
});

export const walletsRepo = (db: Database, vault: WalletVault) => ({
  async findSolana(userId: string): Promise<PlatformWallet | null> {
    const [row] = await db
      .select()
      .from(platformWallets)
      .where(and(eq(platformWallets.userId, userId), eq(platformWallets.chain, "solana")))
      .limit(1);

    return row ?? null;
  },

  /**
   * The user's Solana wallet, created on first call. Concurrent first sign-ins are
   * safe: the unique (user_id, chain) index keeps one row and the loser's key is discarded.
   */
  async ensureSolana(userId: string): Promise<PlatformWallet> {
    const existing = await this.findSolana(userId);
    if (existing) return existing;

    const { chain, address, envelope } = vault.create(userId);
    await db
      .insert(platformWallets)
      .values({ userId, chain, address, ...envelope })
      .onConflictDoNothing({ target: [platformWallets.userId, platformWallets.chain] });

    const row = await this.findSolana(userId);
    if (!row) throw new Error("platform wallet insert did not persist");

    return row;
  },
});
