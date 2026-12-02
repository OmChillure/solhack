import { Hono } from "hono";
import { z } from "zod";
import { HttpError } from "../lib/errors";
import { assetType, bool, cgId, cgIds, days, page, perPage, priceChangePct } from "../lib/schemas";
import { validate } from "../lib/validate";
import { TTL } from "../services/coingecko/client";
import type { RwaDetail, RwaMarketChart } from "../services/coingecko/types";
import type { AppDeps, AppEnv } from "../types";

/** Tokenized real-world assets: stocks, commodities, ETFs. All values are USD. */
export const rwaRoutes = ({ coingecko: cg }: AppDeps) =>
  new Hono<AppEnv>()
    // Every RWA id (≈ thousands) — cheap, cache for hours.
    .get("/list", validate("query", z.object({ asset_type: assetType })), async (c) =>
      c.json(await cg.get("/rwas/list", c.req.valid("query"), TTL.static)),
    )

    .get(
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
    )

    .get(
      "/:id",
      validate("param", z.object({ id: cgId })),
      validate("query", z.object({ sparkline: bool.default(true), tokens: bool.default(true), perps: bool.default(false) })),
      async (c) => {
        const { id } = c.req.valid("param");
        const q = c.req.valid("query");
        return c.json(
          await cg.get(
            `/rwas/${id}`,
            { tokens: q.tokens, tokenized_market_data: true, sparkline: q.sparkline, perps_market_data: q.perps },
            TTL.market,
          ),
        );
      },
    )

    // Paid plans (Basic+): CEX/DEX liquidity, spread and ±2% depth.
    .get(
      "/:id/tickers",
      validate("param", z.object({ id: cgId })),
      validate(
        "query",
        z.object({
          page,
          order: z.enum(["volume_desc", "volume_asc", "last_traded_at_desc", "last_traded_at_asc"]).optional(),
          depth: bool.optional(),
          issuer_ids: cgIds.optional(),
          exchange_ids: cgIds.optional(),
        }),
      ),
      async (c) =>
        c.json(await cg.get(`/rwas/${c.req.valid("param").id}/tickers`, { dex_pair_format: "symbol", ...c.req.valid("query") }, TTL.market)),
    )

    /**
     * Price history, normalised to `{ source, prices, market_caps, total_volumes }`.
     * Uses /rwas/{id}/market_chart on paid plans; on plans without it, falls back
     * to the chart of the asset's most relevant token (Solana xStock first), which
     * the free Demo plan *can* read via /coins/{id}/market_chart.
     */
    .get(
      "/:id/chart",
      validate("param", z.object({ id: cgId })),
      validate("query", z.object({ days, interval: z.enum(["hourly", "daily"]).optional() })),
      async (c) => {
        const { id } = c.req.valid("param");
        const { days, interval } = c.req.valid("query");
        try {
          const chart = await cg.get<RwaMarketChart>(`/rwas/${id}/market_chart`, { days, interval }, TTL.slow);
          return c.json({
            source: { kind: "rwa" as const, id },
            prices: chart.tokenized_prices,
            market_caps: chart.tokenized_market_caps,
            total_volumes: chart.tokenized_total_volumes,
          });
        } catch (err) {
          if (!(err instanceof HttpError && err.code === "PLAN_REQUIRED")) throw err;
        }

        const detail = await cg.get<RwaDetail>(`/rwas/${id}`, { tokens: true }, TTL.slow);
        const token = pickReferenceToken(detail);
        if (!token) throw new HttpError(404, "NOT_FOUND", `No tokenized version of ${id} has price history`);
        const chart = await cg.get<{ prices: [number, number][]; market_caps: [number, number][]; total_volumes: [number, number][] }>(
          `/coins/${token.id}/market_chart`,
          { vs_currency: "usd", days: days === "max" ? "365" : days, interval: interval === "daily" ? "daily" : undefined },
          TTL.slow,
        );
        return c.json({ source: { kind: "token" as const, id: token.id, name: token.name }, ...chart });
      },
    );

/** Prefer a Solana-native xStock, then any Solana token, then whatever exists. */
function pickReferenceToken(detail: RwaDetail) {
  const tokens = detail.tokens ?? [];
  return (
    tokens.find((t) => t.platforms?.solana && t.issuer_details?.id === "xstocks-ecosystem") ??
    tokens.find((t) => t.platforms?.solana) ??
    tokens[0]
  );
}
