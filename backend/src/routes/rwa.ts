import { Hono } from "hono";
import { z } from "zod";
import { assetType, bool, cgId, cgIds, page, perPage, priceChangePct } from "../lib/schemas";
import { validate } from "../lib/validate";
import { TTL } from "../services/coingecko";
import type { AppDeps, AppEnv } from "../types";

/** The asset list on its own: also served without sign-in under /api/public. */
export const rwaMarketRoutes = ({ coingecko: cg }: AppDeps) =>
  new Hono<AppEnv>().get(
      "/markets",
      validate(
        "query",
        z.object({
          asset_type: assetType,
          ids: cgIds.optional(),
          issuer: z.string().max(100).optional(),
          include_non_tokenized: bool.optional(),
          order: z.enum(["market_cap_asc", "market_cap_desc", "volume_asc", "volume_desc", "id_asc", "id_desc"]).optional(),
          per_page: perPage,
          page,
          sparkline: bool.optional(),
          price_change_percentage: priceChangePct,
        }),
      ),
      async (c) => c.json(await cg.get("/rwas/markets", c.req.valid("query"), TTL.market)),
    );

export const rwaRoutes = (deps: AppDeps) =>
  new Hono<AppEnv>()
    .route("/", rwaMarketRoutes(deps))
    .get(
      "/:id",
      validate("param", z.object({ id: cgId })),
      validate("query", z.object({ sparkline: bool.default(true), tokens: bool.default(true), perps: bool.default(false) })),
      async (c) => {
        const { id } = c.req.valid("param");
        const q = c.req.valid("query");

        return c.json(
          await deps.coingecko.get(
            `/rwas/${id}`,
            { tokens: q.tokens, tokenized_market_data: true, sparkline: q.sparkline, perps_market_data: q.perps },
            TTL.market,
          ),
        );
      },
    );
