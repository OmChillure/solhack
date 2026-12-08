import { and, desc, eq, gte, inArray, lt, notInArray, sql } from "drizzle-orm";
import type { Database } from "./client";
import { fundBaskets, fundReturns, fundRuns, fundSnapshots, fundTokens, fundTrades } from "./schema";
import type { ListedToken, StockToken } from "../services/funds/market";
import type { Snapshot, Trade } from "../services/funds/sources";

export type BasketRow = typeof fundBaskets.$inferSelect;
export type BasketInsert = typeof fundBaskets.$inferInsert;
export type ReturnsRow = typeof fundReturns.$inferSelect;

const toSnapshot = (r: typeof fundSnapshots.$inferSelect): Snapshot => ({
  fund: r.fund,
  source: r.source as Snapshot["source"],
  asOf: r.asOf,
  holdings: r.holdings,
});

export const fundsRepo = (db: Database) => ({
  /* ── source holdings ── */

  async saveSnapshot(s: Snapshot) {
    await db
      .insert(fundSnapshots)
      .values({ fund: s.fund, asOf: s.asOf, source: s.source, holdings: s.holdings })
      .onConflictDoUpdate({
        target: [fundSnapshots.fund, fundSnapshots.asOf],
        set: { holdings: s.holdings, source: s.source, fetchedAt: sql`now()` },
      });
  },

  async latestSnapshots(): Promise<Map<string, Snapshot>> {
    const rows = await db
      .selectDistinctOn([fundSnapshots.fund])
      .from(fundSnapshots)
      .orderBy(fundSnapshots.fund, desc(fundSnapshots.asOf));
    return new Map(rows.map((r) => [r.fund, toSnapshot(r)]));
  },

  /** The newest snapshot of `fund` dated on or before `onOrBefore`, but strictly before `before`. */
  async snapshotBefore(fund: string, before: string): Promise<Snapshot | null> {
    const [row] = await db
      .select()
      .from(fundSnapshots)
      .where(and(eq(fundSnapshots.fund, fund), lt(fundSnapshots.asOf, before)))
      .orderBy(desc(fundSnapshots.asOf))
      .limit(1);
    return row ? toSnapshot(row) : null;
  },

  /* ── ARK trades ── */

  async saveTrades(trades: Trade[]) {
    for (let i = 0; i < trades.length; i += 500) {
      await db
        .insert(fundTrades)
        .values(trades.slice(i, i + 500))
        .onConflictDoUpdate({
          target: [fundTrades.fund, fundTrades.date, fundTrades.ticker, fundTrades.direction],
          set: { shares: sql`excluded.shares`, etfPercent: sql`excluded.etf_percent`, name: sql`excluded.name` },
        });
    }
  },

  async tradesSince(funds: string[], from: string): Promise<Trade[]> {
    if (funds.length === 0) return [];
    const rows = await db
      .select()
      .from(fundTrades)
      .where(and(inArray(fundTrades.fund, funds), gte(fundTrades.date, from)));
    return rows;
  },

  async lastTradeDate(): Promise<string | null> {
    const [row] = await db.select({ d: sql<string | null>`max(${fundTrades.date})` }).from(fundTrades);
    return row?.d ?? null;
  },

  /* ── Solana stock tokens ── */

  /**
   * Replaces the token list with today's, keeping each mint's buy check. Tokens gone from every
   * issuer's list are dropped.
   */
  async syncTokens(tokens: ListedToken[]) {
    if (tokens.length === 0) return; // an empty list means the lookup broke, not that every token vanished
    await db.transaction(async (tx) => {
      await tx.delete(fundTokens).where(notInArray(fundTokens.mint, tokens.map((t) => t.mint)));
      for (let i = 0; i < tokens.length; i += 200) {
        await tx
          .insert(fundTokens)
          .values(tokens.slice(i, i + 200))
          .onConflictDoUpdate({
            target: fundTokens.mint,
            set: {
              key: sql`excluded.key`,
              ticker: sql`excluded.ticker`,
              issuer: sql`excluded.issuer`,
              coinId: sql`excluded.coin_id`,
              symbol: sql`excluded.symbol`,
              name: sql`excluded.name`,
              icon: sql`excluded.icon`,
              volume24h: sql`excluded.volume_24h`,
            },
          });
      }
    });
  },

  /** Every known token, grouped by ticker key. */
  async tokens(): Promise<Map<string, StockToken[]>> {
    const rows = await db.select().from(fundTokens);
    const out = new Map<string, StockToken[]>();
    for (const r of rows) out.set(r.key, [...(out.get(r.key) ?? []), r]);
    return out;
  },

  async tokensByMint(mints: string[]): Promise<Map<string, StockToken>> {
    if (mints.length === 0) return new Map();
    const rows = await db.select().from(fundTokens).where(inArray(fundTokens.mint, mints));
    return new Map(rows.map((r) => [r.mint, r]));
  },

  async saveDecimals(rows: { mint: string; decimals: number }[]) {
    for (let i = 0; i < rows.length; i += 500) {
      const values = sql.join(
        rows.slice(i, i + 500).map((r) => sql`(${r.mint}, ${r.decimals}::int)`),
        sql`, `,
      );
      await db.execute(sql`update ${fundTokens} set decimals = v.d from (values ${values}) as v(m, d) where ${fundTokens.mint} = v.m`);
    }
  },

  async saveCost(mint: string, cost1k: number | null, checkedAt: Date) {
    await db
      .update(fundTokens)
      .set({ cost1k, routable: cost1k !== null, checkedAt })
      .where(eq(fundTokens.mint, mint));
  },

  /* ── price history ── */

  /** 1, 3, 6 and 12-month price changes, by ticker key. */
  async returns(): Promise<Map<string, ReturnsRow>> {
    const rows = await db.select().from(fundReturns);
    return new Map(rows.map((r) => [r.key, r]));
  },

  /** Drops the returns of every stock not in `keep`. */
  async pruneReturns(keep: string[]) {
    if (keep.length === 0) return; // nothing held means the run broke, not that every fund emptied
    await db.delete(fundReturns).where(notInArray(fundReturns.key, keep));
  },

  async saveReturns(row: ReturnsRow) {
    const { key: _k, ...rest } = row;
    await db.insert(fundReturns).values(row).onConflictDoUpdate({ target: fundReturns.key, set: rest });
  },

  /* ── baskets ── */

  async saveBasket(row: BasketInsert) {
    const { slug: _s, asOf: _a, ...rest } = row;
    await db
      .insert(fundBaskets)
      .values(row)
      .onConflictDoUpdate({ target: [fundBaskets.slug, fundBaskets.asOf], set: { ...rest, builtAt: sql`now()` } });
  },

  /** The version before `asOf`, to see what changed. */
  async basketBefore(slug: string, asOf: string): Promise<BasketRow | null> {
    const [row] = await db
      .select()
      .from(fundBaskets)
      .where(and(eq(fundBaskets.slug, slug), lt(fundBaskets.asOf, asOf)))
      .orderBy(desc(fundBaskets.asOf))
      .limit(1);
    return row ?? null;
  },

  async latestBaskets(): Promise<BasketRow[]> {
    return db.selectDistinctOn([fundBaskets.slug]).from(fundBaskets).orderBy(fundBaskets.slug, desc(fundBaskets.asOf));
  },

  async latestBasket(slug: string): Promise<BasketRow | null> {
    const [row] = await db.select().from(fundBaskets).where(eq(fundBaskets.slug, slug)).orderBy(desc(fundBaskets.asOf)).limit(1);
    return row ?? null;
  },

  /* ── job runs ── */

  async startRun(): Promise<number> {
    const [row] = await db.insert(fundRuns).values({}).returning({ id: fundRuns.id });
    return row!.id;
  },

  async finishRun(id: number, ok: boolean, report: Record<string, unknown>) {
    await db.update(fundRuns).set({ ok, report, finishedAt: sql`now()` }).where(eq(fundRuns.id, id));
  },

  async lastRun() {
    const [row] = await db.select().from(fundRuns).orderBy(desc(fundRuns.startedAt)).limit(1);
    return row ?? null;
  },
});

export type FundsRepo = ReturnType<typeof fundsRepo>;
