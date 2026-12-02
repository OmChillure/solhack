import { Hono } from "hono";
import { z } from "zod";
import { address, bool, network, ohlcvTimeframe } from "../lib/schemas";
import { validate } from "../lib/validate";
import { TTL } from "../services/coingecko/client";
import type { AppDeps, AppEnv } from "../types";

const POOL_INCLUDE = "base_token,quote_token,dex";
const tokenParams = z.object({ network, address });
const ohlcvQuery = {
  aggregate: z.enum(["1", "4", "5", "12", "15", "30"]).optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
  before_timestamp: z.coerce.number().int().positive().optional(),
  currency: z.enum(["usd", "token"]).optional(),
  include_empty_intervals: bool.optional(),
};

/**
 * On-chain DEX data (GeckoTerminal) — use network "solana" for xStocks & friends.
 * Endpoints marked Analyst+ answer PLAN_REQUIRED on lower plans.
 */
export const onchainRoutes = ({ coingecko: cg }: AppDeps) =>
  new Hono<AppEnv>()
    /** Tokenized-stock pools (e.g. TSLAx/USDC) across networks — Analyst+ megafilter. */
    .get(
      "/rwa-pools",
      validate(
        "query",
        z.object({
          networks: z.string().regex(/^[a-z0-9_-]+(,[a-z0-9_-]+)*$/).default("solana"),
          sort: z
            .enum(["h24_volume_usd_desc", "reserve_in_usd_desc", "h24_tx_count_desc", "h24_trending", "h6_trending", "h24_price_change_percentage_desc", "h24_price_change_percentage_asc", "pool_created_at_desc"])
            .default("h24_volume_usd_desc"),
          page: z.coerce.number().int().min(1).max(50).optional(),
          reserve_in_usd_min: z.coerce.number().nonnegative().optional(),
          h24_volume_usd_min: z.coerce.number().nonnegative().optional(),
        }),
      ),
      async (c) =>
        c.json(
          await cg.get(
            "/onchain/pools/megafilter",
            { quote_token_preset: "rwa_stock", include: `${POOL_INCLUDE},network`, ...c.req.valid("query") },
            TTL.market,
          ),
        ),
    )

    .get(
      "/networks/:network/trending-pools",
      validate("param", z.object({ network })),
      validate("query", z.object({ duration: z.enum(["5m", "1h", "6h", "24h"]).optional(), page: z.coerce.number().int().min(1).max(10).optional() })),
      async (c) =>
        c.json(await cg.get(`/onchain/networks/${c.req.valid("param").network}/trending_pools`, { include: POOL_INCLUDE, ...c.req.valid("query") }, TTL.market)),
    )

    /** Up to 30 comma-separated addresses → USD prices (+ mcap / vol / 24h change). */
    .get(
      "/networks/:network/token-price/:addresses",
      validate("param", z.object({ network, addresses: z.string().regex(/^[A-Za-z0-9_-]{20,100}(,[A-Za-z0-9_-]{20,100}){0,29}$/) })),
      async (c) => {
        const { network, addresses } = c.req.valid("param");
        return c.json(
          await cg.get(
            `/onchain/simple/networks/${network}/token_price/${addresses}`,
            { include_market_cap: true, include_24hr_vol: true, include_24hr_price_change: true, include_total_reserve_in_usd: true },
            TTL.live,
          ),
        );
      },
    )

    .get("/networks/:network/tokens/:address", validate("param", tokenParams), validate("query", z.object({ include_pools: bool.default(true) })), async (c) => {
      const { network, address } = c.req.valid("param");
      return c.json(
        await cg.get(`/onchain/networks/${network}/tokens/${address}`, { include: c.req.valid("query").include_pools ? "top_pools" : undefined }, TTL.market),
      );
    })

    .get(
      "/networks/:network/tokens/:address/pools",
      validate("param", tokenParams),
      validate(
        "query",
        z.object({
          page: z.coerce.number().int().min(1).max(10).optional(),
          sort: z.enum(["h24_volume_usd_liquidity_desc", "h24_tx_count_desc", "h24_volume_usd_desc"]).optional(),
        }),
      ),
      async (c) => {
        const { network, address } = c.req.valid("param");
        return c.json(await cg.get(`/onchain/networks/${network}/tokens/${address}/pools`, { include: POOL_INCLUDE, ...c.req.valid("query") }, TTL.market));
      },
    )

    // Analyst+: candles from the token's most liquid pool.
    .get(
      "/networks/:network/tokens/:address/ohlcv/:timeframe",
      validate("param", tokenParams.extend({ timeframe: ohlcvTimeframe })),
      validate("query", z.object(ohlcvQuery)),
      async (c) => {
        const { network, address, timeframe } = c.req.valid("param");
        return c.json(await cg.get(`/onchain/networks/${network}/tokens/${address}/ohlcv/${timeframe}`, c.req.valid("query"), TTL.market));
      },
    )

    // Analyst+ (beta): top holders, optionally with PnL.
    .get(
      "/networks/:network/tokens/:address/holders",
      validate("param", tokenParams),
      validate("query", z.object({ holders: z.string().regex(/^(\d{1,2}|max)$/).default("20"), pnl: bool.default(false) })),
      async (c) => {
        const { network, address } = c.req.valid("param");
        const { holders, pnl } = c.req.valid("query");
        return c.json(
          await cg.get(`/onchain/networks/${network}/tokens/${address}/top_holders`, { holders, include_pnl_details: pnl }, TTL.slow),
        );
      },
    )

    // Analyst+ (beta): holder count over time.
    .get(
      "/networks/:network/tokens/:address/holders-chart",
      validate("param", tokenParams),
      validate("query", z.object({ days: z.enum(["7", "30", "max"]).default("30") })),
      async (c) => {
        const { network, address } = c.req.valid("param");
        return c.json(await cg.get(`/onchain/networks/${network}/tokens/${address}/holders_chart`, c.req.valid("query"), TTL.slow));
      },
    )

    .get(
      "/networks/:network/pools/:address/ohlcv/:timeframe",
      validate("param", tokenParams.extend({ timeframe: ohlcvTimeframe })),
      validate("query", z.object({ ...ohlcvQuery, token: z.string().regex(/^(base|quote|[A-Za-z0-9_-]{20,100})$/).optional() })),
      async (c) => {
        const { network, address, timeframe } = c.req.valid("param");
        return c.json(await cg.get(`/onchain/networks/${network}/pools/${address}/ohlcv/${timeframe}`, c.req.valid("query"), TTL.market));
      },
    )

    .get(
      "/networks/:network/pools/:address/trades",
      validate("param", tokenParams),
      validate(
        "query",
        z.object({
          trade_volume_in_usd_greater_than: z.coerce.number().nonnegative().optional(),
          token: z.string().regex(/^(base|quote|[A-Za-z0-9_-]{20,100})$/).optional(),
        }),
      ),
      async (c) => {
        const { network, address } = c.req.valid("param");
        return c.json(await cg.get(`/onchain/networks/${network}/pools/${address}/trades`, c.req.valid("query"), TTL.live));
      },
    );
