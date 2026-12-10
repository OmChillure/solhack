import { and, desc, eq, ne, sql } from "drizzle-orm";
import type { Database } from "./client";
import { fundOrders, fundPositions, users, type FundLeg, type FundOrder, type FundOrderKind, type FundPosition } from "./schema";

export const positionsRepo = (db: Database) => ({
  async get(userId: string, slug: string): Promise<FundPosition | null> {
    const [row] = await db.select().from(fundPositions).where(and(eq(fundPositions.userId, userId), eq(fundPositions.slug, slug))).limit(1);
    return row ?? null;
  },

  async forUser(userId: string): Promise<FundPosition[]> {
    return db.select().from(fundPositions).where(eq(fundPositions.userId, userId));
  },

  /** Positions Tape may rebalance, with the wallet each one trades from. */
  async autoRebalancing(): Promise<(FundPosition & { wallet: string | null })[]> {
    const rows = await db
      .select({ p: fundPositions, wallet: users.walletAddress })
      .from(fundPositions)
      .innerJoin(users, eq(users.id, fundPositions.userId))
      .where(eq(fundPositions.autoRebalance, true));
    return rows.map((r) => ({ ...r.p, wallet: r.wallet }));
  },

  /** Records a finished trade: the new token amounts, and the USDC that went in or came out. */
  async applyTrade(userId: string, slug: string, units: Record<string, string>, netDepositDelta: number, rebalanced = false) {
    await db
      .insert(fundPositions)
      .values({ userId, slug, units, netDepositUsd: netDepositDelta, rebalancedAt: rebalanced ? new Date() : null })
      .onConflictDoUpdate({
        target: [fundPositions.userId, fundPositions.slug],
        set: {
          units,
          netDepositUsd: sql`${fundPositions.netDepositUsd} + ${netDepositDelta}`,
          updatedAt: sql`now()`,
          ...(rebalanced ? { rebalancedAt: sql`now()` } : {}),
        },
      });
  },

  async setAutoRebalance(userId: string, slug: string, on: boolean, privyWalletId: string | null) {
    await db
      .insert(fundPositions)
      .values({ userId, slug, autoRebalance: on, privyWalletId })
      .onConflictDoUpdate({
        target: [fundPositions.userId, fundPositions.slug],
        set: { autoRebalance: on, privyWalletId, updatedAt: sql`now()` },
      });
  },

  async createOrder(o: { userId: string; slug: string; kind: FundOrderKind; wallet: string; legs: FundLeg[] }): Promise<FundOrder> {
    const [row] = await db.insert(fundOrders).values(o).returning();
    return row!;
  },

  async order(id: string, userId: string): Promise<FundOrder | null> {
    const [row] = await db.select().from(fundOrders).where(and(eq(fundOrders.id, id), eq(fundOrders.userId, userId))).limit(1);
    return row ?? null;
  },

  /** Marks a quoted order as being sent; false if it was already sent (or is being sent). */
  async claimOrder(id: string): Promise<boolean> {
    const rows = await db
      .update(fundOrders)
      .set({ status: "sending" })
      .where(and(eq(fundOrders.id, id), eq(fundOrders.status, "quoted")))
      .returning({ id: fundOrders.id });
    return rows.length > 0;
  },

  async finishOrder(id: string, legs: FundLeg[], status: FundOrder["status"]) {
    await db.update(fundOrders).set({ legs, status, finishedAt: new Date() }).where(eq(fundOrders.id, id));
  },

  /** Orders that were sent; quotes nobody signed are left out. */
  async recentOrders(userId: string, slug: string, limit = 10): Promise<FundOrder[]> {
    return db
      .select()
      .from(fundOrders)
      .where(and(eq(fundOrders.userId, userId), eq(fundOrders.slug, slug), ne(fundOrders.status, "quoted")))
      .orderBy(desc(fundOrders.createdAt))
      .limit(limit);
  },
});
