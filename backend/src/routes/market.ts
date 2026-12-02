import { Hono } from "hono";
import { z } from "zod";
import { HttpError } from "../lib/errors";
import { validate } from "../lib/validate";
import { TTL } from "../services/coingecko/client";
import type { Category } from "../services/coingecko/types";
import type { AppDeps, AppEnv } from "../types";

/** CoinGecko category ids that are tokenized real-world assets. */
export const RWA_CATEGORY_IDS = [
  "real-world-assets-rwa",
  "tokenized-stock",
  "xstocks-ecosystem",
  "bstocks-ecosystem",
  "ondo-tokenized-assets",
  "tokenized-pre-ipo-stocks",
  "tokenized-exchange-traded-funds-etfs",
  "tokenized-gold",
  "tokenized-commodities",
  "tokenized-treasury-bills-t-bills",
  "tokenized-treasury-bonds-t-bonds",
  "robinhood-chain-stocks-ecosystem",
];
const RWA_NAME = /tokeni[sz]ed|real world|\brwa\b|xstock|bstock|treasur|stocks? ecosystem/i;

/** Market-wide data: global stats, search, trending, RWA sectors, API usage. */
export const marketRoutes = ({ coingecko: cg }: AppDeps) =>
  new Hono<AppEnv>()
    .get("/global", async (c) => c.json(await cg.get("/global", {}, TTL.market)))
    .get("/trending", async (c) => c.json(await cg.get("/search/trending", {}, TTL.slow)))
    .get("/search", validate("query", z.object({ q: z.string().trim().min(1).max(100) })), async (c) =>
      c.json(await cg.get("/search", { query: c.req.valid("query").q }, TTL.slow)),
    )
    /** Every RWA-related category with market cap / volume, biggest first. */
    .get("/rwa-categories", async (c) => {
      const all = await cg.get<Category[]>("/coins/categories", { order: "market_cap_desc" }, TTL.slow);
      const wanted = new Set(RWA_CATEGORY_IDS);
      return c.json(all.filter((cat) => wanted.has(cat.id) || RWA_NAME.test(cat.name)));
    })
    /** Plan + monthly credit usage for the configured key (paid plans only). */
    .get("/usage", async (c) => {
      if (cg.plan === "demo") throw new HttpError(403, "PLAN_REQUIRED", "/key usage stats need a paid (pro) API key");
      return c.json(await cg.get("/key", {}, TTL.none));
    });
