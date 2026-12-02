import { sql } from "drizzle-orm";
import { Hono } from "hono";
import type { AppDeps, AppEnv } from "../types";

const startedAt = Date.now();

/** Public liveness / readiness probes. */
export const healthRoutes = ({ db, coingecko }: AppDeps) =>
  new Hono<AppEnv>()
    .get("/", (c) => c.json({ ok: true, uptimeSec: Math.round((Date.now() - startedAt) / 1000) }))
    .get("/ready", async (c) => {
      const check = async (fn: () => Promise<unknown>) => {
        try {
          await fn();
          return "ok" as const;
        } catch (err) {
          return `error: ${err instanceof Error ? err.message : String(err)}`;
        }
      };
      const [database, coingeckoStatus] = await Promise.all([
        check(() => db.execute(sql`select 1`)),
        check(() => coingecko.get("/ping", {}, 60_000)),
      ]);
      const ok = database === "ok" && coingeckoStatus === "ok";
      return c.json({ ok, checks: { database, coingecko: coingeckoStatus, coingeckoPlan: coingecko.plan } }, ok ? 200 : 503);
    });
