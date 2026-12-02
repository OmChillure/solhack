import { eq, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { users, type User } from "../db/schema";

export const usersRepo = (db: Database) => ({
  async findByDid(privyDid: string): Promise<User | undefined> {
    const [row] = await db.select().from(users).where(eq(users.privyDid, privyDid)).limit(1);
    return row;
  },

  /** Insert-or-update on every login; profile fields only overwrite when we have a value. */
  async upsert(input: { privyDid: string; walletAddress?: string | null; email?: string | null }): Promise<User> {
    const [row] = await db
      .insert(users)
      .values({ privyDid: input.privyDid, walletAddress: input.walletAddress ?? null, email: input.email ?? null })
      .onConflictDoUpdate({
        target: users.privyDid,
        set: {
          walletAddress: sql`coalesce(excluded.wallet_address, ${users.walletAddress})`,
          email: sql`coalesce(excluded.email, ${users.email})`,
          lastSeenAt: sql`now()`,
        },
      })
      .returning();
    return row!;
  },
});
