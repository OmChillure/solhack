import { sql } from "drizzle-orm";
import { index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * RLS is enabled on every table with *no* policies: Supabase's public Data API
 * (anon / authenticated roles) can't read or write them. The backend connects as
 * the `postgres` owner role, which bypasses RLS.
 */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    privyDid: text("privy_did").notNull(),
    /** Null until the first identity-token sync. */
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

/**
 * Each user's custodial Solana wallet, created at first sign-in. Holds ciphertext only
 * (see services/wallet-vault.ts); the master key never lives here. Rows with chain =
 * 'ethereum' are from an earlier version: no longer created or served, kept recoverable.
 */
export const platformWallets = pgTable(
  "platform_wallets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chain: text("chain").notNull().default("solana"),
    address: text("address").notNull(),
    keyVersion: integer("key_version").notNull(),
    ciphertext: text("ciphertext").notNull(),
    iv: text("iv").notNull(),
    authTag: text("auth_tag").notNull(),
    wrappedDek: text("wrapped_dek").notNull(),
    dekIv: text("dek_iv").notNull(),
    dekAuthTag: text("dek_auth_tag").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("platform_wallets_user_chain_key").on(t.userId, t.chain), uniqueIndex("platform_wallets_address_key").on(t.address)],
).enableRLS();

export type User = typeof users.$inferSelect;
export type PlatformWallet = typeof platformWallets.$inferSelect;
export type WatchItem = typeof watchlist.$inferSelect;
export type WatchKind = (typeof watchKind.enumValues)[number];
