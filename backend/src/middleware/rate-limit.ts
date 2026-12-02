import { createMiddleware } from "hono/factory";
import { HttpError } from "../lib/errors";
import type { AppEnv } from "../types";

/**
 * Fixed-window limiter keyed by Privy user (falls back to client IP).
 * In-memory → per process; good enough for a single Bun instance.
 */
export const rateLimit = (opts: { limit: number; windowMs?: number }) => {
  const windowMs = opts.windowMs ?? 60_000;
  const hits = new Map<string, { count: number; resetAt: number }>();

  // Sweep expired windows so the map can't grow unbounded.
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
  }, windowMs).unref?.();

  return createMiddleware<AppEnv>(async (c, next) => {
    const key =
      c.get("auth")?.privyDid ??
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      c.req.header("x-real-ip") ??
      "anonymous";
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count++;

    const remaining = Math.max(0, opts.limit - entry.count);
    c.header("RateLimit-Limit", String(opts.limit));
    c.header("RateLimit-Remaining", String(remaining));
    c.header("RateLimit-Reset", String(Math.ceil((entry.resetAt - now) / 1000)));

    if (entry.count > opts.limit) {
      c.header("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new HttpError(429, "RATE_LIMITED", "Too many requests — slow down");
    }
    await next();
  });
};
