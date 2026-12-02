import { sql } from "drizzle-orm";
import { index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * RLS is enabled on every table with *no* policies: Supabase's public Data API
 * (anon / authenticated roles) can't read or write them. The backend connects as
 * the `postgres` owner role, which bypasses RLS.
 */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Privy user DID, e.g. did:privy:cm3... */
    privyDid: text("privy_did").notNull(),
    /** Primary Solana wallet linked in Privy (null until the first identity-token sync). */
    walletAddress: text("wallet_address"),
    email: text("email"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_privy_did_key").on(t.privyDid), index("users_wallet_idx").on(t.walletAddress)],
).enableRLS();

export const watchKind = pgEnum("watch_kind", ["rwa", "coin", "token"]);

export const watchlist = pgTable(
  "watchlist",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: watchKind("kind").notNull(),
    /** CoinGecko RWA id / coin id, or a Solana mint address for kind = token. */
    assetId: text("asset_id").notNull(),
    label: text("label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [uniqueIndex("watchlist_user_asset_key").on(t.userId, t.kind, t.assetId)],
).enableRLS();

export type User = typeof users.$inferSelect;
export type WatchItem = typeof watchlist.$inferSelect;
export type WatchKind = (typeof watchKind.enumValues)[number];
