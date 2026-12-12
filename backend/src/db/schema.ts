import { sql } from "drizzle-orm";
import { boolean, date, doublePrecision, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { BasketHolding, FundMove, RebalanceMove } from "../services/funds/baskets";
import type { IssuerId } from "../services/funds/market";
import type { Holding } from "../services/funds/sources";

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

/* ── Funds: what big funds hold, the Solana stock tokens we can buy, and our baskets ── */

/** One day of a source fund's holdings (ARKK, MTUM, XLK…), as the issuer published it. */
export const fundSnapshots = pgTable(
  "fund_snapshots",
  {
    fund: text("fund").notNull(),
    asOf: date("as_of").notNull(),
    source: text("source").notNull(),
    holdings: jsonb("holdings").$type<Holding[]>().notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.fund, t.asOf] })],
).enableRLS();

/** ARK's daily trades (from arkfunds.io). */
export const fundTrades = pgTable(
  "fund_trades",
  {
    fund: text("fund").notNull(),
    date: date("date").notNull(),
    ticker: text("ticker").notNull(),
    name: text("name").notNull(),
    direction: text("direction").$type<"buy" | "sell">().notNull(),
    shares: doublePrecision("shares").notNull(),
    /** Share of the fund the trade moved, in percent. */
    etfPercent: doublePrecision("etf_percent").notNull(),
  },
  (t) => [primaryKey({ columns: [t.fund, t.date, t.ticker, t.direction] }), index("fund_trades_date_idx").on(t.date)],
).enableRLS();

/** Every Solana stock token from the four issuers (CoinGecko and Jupiter, refreshed each run), with the last Jupiter buy check. */
export const fundTokens = pgTable(
  "fund_tokens",
  {
    mint: text("mint").primaryKey(),
    key: text("key").notNull(),
    ticker: text("ticker").notNull(),
    issuer: text("issuer").$type<IssuerId>().notNull(),
    /** Null when CoinGecko doesn't list the token (Jupiter prices it). */
    coinId: text("coin_id"),
    symbol: text("symbol").notNull(),
    name: text("name").notNull(),
    icon: text("icon"),
    /** 24h trading volume, in dollars. */
    volume24h: doublePrecision("volume_24h"),
    /** From Jupiter's token list. */
    decimals: integer("decimals"),
    /** Cost of a $1,000 buy through Jupiter, in percent. Null until checked. */
    cost1k: doublePrecision("cost_1k"),
    /** False when Jupiter can't fill the buy. Null until checked. */
    routable: boolean("routable"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
  },
  (t) => [index("fund_tokens_key_idx").on(t.key)],
).enableRLS();

/** A Tape basket on one day: its weights, why it is (not) listed, and what moved. */
export const fundBaskets = pgTable(
  "fund_baskets",
  {
    slug: text("slug").notNull(),
    asOf: date("as_of").notNull(),
    builtAt: timestamp("built_at", { withTimezone: true }).notNull().defaultNow(),
    listed: boolean("listed").notNull(),
    reason: text("reason"),
    /** Share of the real fund (by weight) with a Solana token, 0–1. */
    coverage: doublePrecision("coverage"),
    /** Share of the real fund the basket holds, 0–1. */
    copied: doublePrecision("copied"),
    sourceAsOf: date("source_as_of"),
    holdings: jsonb("holdings").$type<BasketHolding[]>().notNull(),
    moves: jsonb("moves").$type<FundMove[]>().notNull(),
    rebalance: jsonb("rebalance").$type<RebalanceMove[]>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.slug, t.asOf] })],
).enableRLS();

/**
 * A stock's price change over 1, 3, 6 and 12 months: from its closing price (Tiingo), or where Tiingo
 * doesn't have it, from the oldest of its Solana tokens on CoinGecko. Null where the history is too short.
 */
export const fundReturns = pgTable("fund_returns", {
  key: text("key").primaryKey(),
  source: text("source").$type<"stock" | "token">().notNull().default("token"),
  /** The CoinGecko coin a token-based history came from. */
  coinId: text("coin_id"),
  change30d: doublePrecision("change_30d"),
  change90d: doublePrecision("change_90d"),
  change180d: doublePrecision("change_180d"),
  change365d: doublePrecision("change_365d"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const fundRuns = pgTable("fund_runs", {
  id: serial("id").primaryKey(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  ok: boolean("ok"),
  report: jsonb("report").$type<Record<string, unknown>>(),
}).enableRLS();

/* ── Fund trading: what each user's funds hold, and every fund trade ── */

/**
 * A user's stake in one Tape fund: the raw token amounts the fund's own trades bought for them, by
 * mint. Two funds can hold the same token; each only counts what it bought.
 */
export const fundPositions = pgTable(
  "fund_positions",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    /** Mint → raw amount (base units, as a decimal string). */
    units: jsonb("units").$type<Record<string, string>>().notNull().default({}),
    /** USDC put in minus USDC taken out, in dollars. */
    netDepositUsd: doublePrecision("net_deposit_usd").notNull().default(0),
    /** The user let Tape sign this fund's rebalance trades (a Privy signer on their wallet). */
    autoRebalance: boolean("auto_rebalance").notNull().default(false),
    /** Privy's id for the user's wallet, needed to sign for it. */
    privyWalletId: text("privy_wallet_id"),
    rebalancedAt: timestamp("rebalanced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.slug] }), index("fund_positions_auto_idx").on(t.autoRebalance)],
).enableRLS();

export type FundOrderKind = "buy" | "sell" | "rebalance";
export type FundOrderStatus = "quoted" | "sending" | "done" | "partial" | "failed";

/** One swap inside a fund trade. */
export interface FundLeg {
  mint: string;
  ticker: string;
  side: "buy" | "sell";
  inputMint: string;
  outputMint: string;
  /** Raw amounts, as quoted. */
  inAmount: string;
  outAmount: string;
  inUsd: number | null;
  outUsd: number | null;
  /** Token-account deposit Jupiter charged, in dollars (comes back when the account is closed). */
  depositUsd: number;
  requestId: string | null;
  status: "quoted" | "blocked" | "done" | "failed";
  /** Why it was blocked or failed. */
  reason?: string;
  signature?: string;
  /** Share of the value lost to fee and spread, when priced. */
  loss?: number | null;
  /** Blocked only for its price, and within what the user may accept: it can be included if they say so. */
  overridable?: boolean;
}

export const fundOrders = pgTable(
  "fund_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    kind: text("kind").$type<FundOrderKind>().notNull(),
    status: text("status").$type<FundOrderStatus>().notNull().default("quoted"),
    wallet: text("wallet").notNull(),
    legs: jsonb("legs").$type<FundLeg[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("fund_orders_user_idx").on(t.userId, t.createdAt)],
).enableRLS();

export type User = typeof users.$inferSelect;
export type FundPosition = typeof fundPositions.$inferSelect;
export type FundOrder = typeof fundOrders.$inferSelect;
export type WatchItem = typeof watchlist.$inferSelect;
export type WatchKind = (typeof watchKind.enumValues)[number];
