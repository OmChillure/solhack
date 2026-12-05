import { asc, eq } from "drizzle-orm";
import type { Database } from "./client";
import { platformWallets, type PlatformWallet } from "./schema";
import { CHAINS, type WalletVault } from "../services/wallet-vault";

/** Only these fields ever leave the server. */
export const publicWallet = (w: PlatformWallet) => ({
  address: w.address,
  chain: w.chain,
  createdAt: w.createdAt,
});

export const walletsRepo = (db: Database, vault: WalletVault) => ({
  async listByUser(userId: string): Promise<PlatformWallet[]> {
    return db.select().from(platformWallets).where(eq(platformWallets.userId, userId)).orderBy(asc(platformWallets.createdAt));
  },

  /**
   * Creates any missing chain. Concurrent first logins are safe: the unique
   * (user_id, chain) index keeps one row and the loser's key is discarded.
   */
  async ensureForUser(userId: string): Promise<PlatformWallet[]> {
    const existing = await this.listByUser(userId);
    const missing = CHAINS.filter((c) => !existing.some((w) => w.chain === c));

    if (!missing.length) return existing;

    await db
      .insert(platformWallets)
      .values(
        missing.map((chain) => {
          const { address, envelope } = vault.create(userId, chain);

          return { userId, chain, address, ...envelope };
        }),
      )
      .onConflictDoNothing({ target: [platformWallets.userId, platformWallets.chain] });

    return this.listByUser(userId);
  },
});
