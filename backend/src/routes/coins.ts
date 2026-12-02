import { Hono } from "hono";
import { z } from "zod";
import { bool, cgId, cgIds, days, marketOrder, page, perPage, priceChangePct } from "../lib/schemas";
import { validate } from "../lib/validate";
import { TTL } from "../services/coingecko/client";
import type { AppDeps, AppEnv } from "../types";

const vsCurrency = z.string().regex(/^[a-z]{2,10}$/).default("usd");

/** Coins (incl. tokenized-stock tokens such as tesla-xstock) and categories. */
export const coinRoutes = ({ coingecko: cg }: AppDeps) =>
  new Hono<AppEnv>()
    /** e.g. ?category=xstocks-ecosystem — every token in a category with market data. */
    .get(
      "/markets",
      validate(
        "query",
        z.object({
          vs_currency: vsCurrency,
          category: z.string().regex(/^[a-z0-9-]{1,100}$/).optional(),
          ids: cgIds.optional(),
          order: marketOrder,
          per_page: perPage,
          page,
          sparkline: bool.optional(),
          price_change_percentage: priceChangePct,
        }),
      ),
      async (c) => c.json(await cg.get("/coins/markets", c.req.valid("query"), TTL.market)),
    )
    // Static paths are registered before "/:id" so they win.
    .get(
      "/categories",
      validate(
        "query",
        z.object({
          order: z
            .enum(["market_cap_desc", "market_cap_asc", "name_desc", "name_asc", "market_cap_change_24h_desc", "market_cap_change_24h_asc"])
            .optional(),
        }),
      ),
      async (c) => c.json(await cg.get("/coins/categories", c.req.valid("query"), TTL.slow)),
    )
    .get("/categories/list", async (c) => c.json(await cg.get("/coins/categories/list", {}, TTL.static)))
    .get(
      "/:id",
      validate("param", z.object({ id: cgId })),
      validate("query", z.object({ sparkline: bool.default(false) })),
      async (c) =>
        c.json(
          await cg.get(
            `/coins/${c.req.valid("param").id}`,
            {
              localization: false,
              tickers: false,
              community_data: false,
              developer_data: false,
              market_data: true,
              sparkline: c.req.valid("query").sparkline,
            },
            TTL.market,
          ),
        ),
    )
    .get(
      "/:id/chart",
      validate("param", z.object({ id: cgId })),
      validate("query", z.object({ vs_currency: vsCurrency, days, interval: z.enum(["hourly", "daily"]).optional() })),
      async (c) => c.json(await cg.get(`/coins/${c.req.valid("param").id}/market_chart`, c.req.valid("query"), TTL.slow)),
    );
