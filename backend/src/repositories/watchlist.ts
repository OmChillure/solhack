import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../db/client";
import { watchlist, type WatchItem, type WatchKind } from "../db/schema";

export const watchlistRepo = (db: Database) => ({
  list(userId: string): Promise<WatchItem[]> {
    return db.select().from(watchlist).where(eq(watchlist.userId, userId)).orderBy(desc(watchlist.createdAt));
  },

  async add(userId: string, item: { kind: WatchKind; assetId: string; label?: string | null }): Promise<WatchItem> {
    const [row] = await db
      .insert(watchlist)
      .values({ userId, kind: item.kind, assetId: item.assetId, label: item.label ?? null })
      .onConflictDoUpdate({
        target: [watchlist.userId, watchlist.kind, watchlist.assetId],
        set: { label: item.label ?? null },
      })
      .returning();
    return row!;
  },

  async remove(userId: string, kind: WatchKind, assetId: string): Promise<boolean> {
    const rows = await db
      .delete(watchlist)
      .where(and(eq(watchlist.userId, userId), eq(watchlist.kind, kind), eq(watchlist.assetId, assetId)))
      .returning({ id: watchlist.id });
    return rows.length > 0;
  },
});
