import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { z } from "zod";
import { fundsRepo, type BasketRow, type ReturnsRow } from "../db/funds";
import { notFound } from "../lib/errors";
import { rateLimit } from "../lib/rate-limit";
import { validate } from "../lib/validate";
import { FUNDS, RULES, fundBySlug, minHoldings, type BasketHolding, type FundDef } from "../services/funds/baskets";
import { livePrices, priceKey, type Prices } from "../services/funds/market";
import { TTL } from "../services/coingecko";
import { SOURCE_FUNDS, tickerKey } from "../services/funds/sources";
import type { AppDeps, AppEnv } from "../types";

/** Tape funds, public (no sign-in), with live prices from CoinGecko (Jupiter for tokens it doesn't list). Served under /api/public/funds. */

const source = (def: FundDef) => {
  const s = SOURCE_FUNDS[def.source]!;
  return { fund: s.fund, name: s.name, issuer: s.issuer, page: s.page };
};

type Returns = Map<string, ReturnsRow>;
type Period = "change30d" | "change90d" | "change180d" | "change365d";

/** A 1/3/6/12-month figure needs price history for at least this share of the basket's weight. */
const MIN_HISTORY_WEIGHT = 0.8;

/**
 * Weighted average of a per-holding value over the holdings that have one (a period's price change:
 * what today's basket would have returned had it been held that long). Null when less than
 * `minWeight` of the basket has a value.
 */
function weighted(holdings: BasketHolding[], value: (h: BasketHolding) => number | null | undefined, minWeight = 0): number | null {
  let w = 0;
  let sum = 0;
  for (const h of holdings) {
    const v = value(h);
    if (typeof v !== "number") continue;
    w += h.weight;
    sum += h.weight * v;
  }
  return w > 0 && w >= minWeight ? sum / w : null;
}

const periodChange = (holdings: BasketHolding[], returns: Returns, period: Period) =>
  weighted(holdings, (h) => returns.get(tickerKey(h.ticker))?.[period], MIN_HISTORY_WEIGHT);

function card(def: FundDef, row: BasketRow, prices: Prices, returns: Returns) {
  return {
    slug: def.slug,
    name: def.name,
    kind: def.kind,
    tagline: def.tagline,
    rule: def.rule,
    sources: [source(def)],
    asOf: row.sourceAsOf ?? row.asOf,
    builtAt: row.builtAt,
    listed: row.listed,
    reason: row.reason,
    holdingsCount: row.holdings.length,
    change24h: weighted(row.holdings, (h) => prices.get(priceKey(h))?.change24h),
    /** 1, 3, 6 and 12 months, from the stocks' price history (refreshed daily). */
    change30d: periodChange(row.holdings, returns, "change30d"),
    change90d: periodChange(row.holdings, returns, "change90d"),
    change180d: periodChange(row.holdings, returns, "change180d"),
    change365d: periodChange(row.holdings, returns, "change365d"),
    /** Weighted cost of a $1,000 Jupiter buy of each token (the cost of copying, roughly). */
    cost1k: weighted(row.holdings, (h) => h.cost1k),
    /** Share of the source fund's weight that trades on Solana. */
    coverage: row.coverage,
    /** Share of the source fund's weight this basket holds, after cost and size rules. */
    copied: row.copied,
    issuers: [...new Set(row.holdings.map((h) => h.issuer))],
    top: row.holdings.slice(0, 8).map(({ ticker, symbol, icon, weight, issuer }) => ({ ticker, symbol, icon, weight, issuer })),
    latestMoves: row.moves.slice(0, 3),
    rebalanceCount: row.rebalance.length,
  };
}

const BUY_NOTE = `Each stock is held through a Solana token from xStocks, Backpack Securities, Securitize or Ondo, whichever is cheapest: every token is checked with a $1,000 Jupiter buy (market makers included), and a token that costs more than ${RULES.maxCostPct}% or can't be filled is left out.`;

const RETURNS_NOTE = `Returns over 1, 3, 6 and 12 months are what today's basket would have made over that time, from each stock's daily closing price (Tiingo, with dividends) or, for a stock Tiingo doesn't cover, its Solana tokens' price on CoinGecko. A period shows once stocks making up ${Math.round(MIN_HISTORY_WEIGHT * 100)}% of the basket have that much history.`;

const NOTES = [
  "Holdings come from the fund's daily file, published after the US close by its manager (ARK Invest, BlackRock iShares, State Street SPDR).",
  `The basket copies the fund's weights over the stocks that trade on Solana and spreads the rest over them in proportion. A fund is listed only when at least ${Math.round(RULES.minCoverage * 100)}% of it trades, so its returns stay close to the real fund's.`,
  BUY_NOTE,
  RETURNS_NOTE,
];

export const fundsRoutes = ({ db, coingecko, jupiter, config }: AppDeps) => {
  const repo = fundsRepo(db);

  const pricesOf = async (holdings: BasketHolding[]): Promise<Prices> => {
    try {
      return await livePrices(coingecko, jupiter, holdings);
    } catch {
      return new Map(); // prices are a nice-to-have; the funds still show
    }
  };

  /** Each stock's asset page (CoinGecko's RWA id), by ticker key. Stocks first, then ETFs; biggest wins a shared ticker. */
  const assetPages = async (): Promise<Map<string, string>> => {
    const out = new Map<string, string>();
    try {
      for (const type of ["stock", "etf"] as const) {
        for (let page = 1; page <= 10; page++) {
          const rows = await coingecko.get<{ id: string; symbol: string }[]>("/rwas/markets", { asset_type: type, per_page: 250, page }, TTL.static);
          for (const r of rows) if (!out.has(tickerKey(r.symbol))) out.set(tickerKey(r.symbol), r.id);
          if (rows.length < 250) break;
        }
      }
    } catch {
      // Without the list the holdings just aren't linked.
    }
    return out;
  };

  return new Hono<AppEnv>()
    .use("*", rateLimit({ limit: config.RATE_LIMIT_PER_MINUTE }))
    .use(
      "*",
      createMiddleware<AppEnv>(async (c, next) => {
        await next();
        c.header("X-Data-Source", "CoinGecko API; stock closing prices from Tiingo; holdings from ARK Invest, BlackRock iShares, State Street SPDR, arkfunds.io; routes from Jupiter");
      }),
    )

    .get("/", async (c) => {
      const [rows, run, returns] = await Promise.all([repo.latestBaskets(), repo.lastRun(), repo.returns()]);
      const bySlug = new Map(rows.map((r) => [r.slug, r]));
      const prices = await pricesOf(rows.filter((r) => r.listed).flatMap((r) => r.holdings));
      const funds = FUNDS.flatMap((def) => {
        const row = bySlug.get(def.slug);
        return row ? [card(def, row, row.listed ? prices : new Map(), returns)] : [];
      }).sort((a, b) => Number(b.listed) - Number(a.listed));

      return c.json({
        funds,
        rules: RULES,
        lastRun: run ? { startedAt: run.startedAt, finishedAt: run.finishedAt, ok: run.ok } : null,
      });
    })

    .get("/:slug", validate("param", z.object({ slug: z.string().regex(/^[a-z0-9-]{1,60}$/) })), async (c) => {
      const def = fundBySlug(c.req.valid("param").slug);
      const row = def ? await repo.latestBasket(def.slug) : null;
      if (!def || !row) throw notFound("No such fund");

      const [prices, returns, pages] = await Promise.all([pricesOf(row.holdings), repo.returns(), assetPages()]);
      return c.json({
        ...card(def, row, prices, returns),
        holdings: row.holdings.map((h) => {
          const r = returns.get(tickerKey(h.ticker));
          return {
            ...h,
            price: prices.get(priceKey(h))?.usd ?? null,
            change24h: prices.get(priceKey(h))?.change24h ?? null,
            change30d: r?.change30d ?? null,
            change90d: r?.change90d ?? null,
            change180d: r?.change180d ?? null,
            change365d: r?.change365d ?? null,
            /** The stock's asset page, where every issuer's token can be traded. */
            rwaId: pages.get(tickerKey(h.ticker)) ?? null,
          };
        }),
        moves: row.moves,
        rebalance: row.rebalance,
        notes: NOTES,
        maxNames: def.maxNames,
        minNames: minHoldings(def),
        cap: def.cap,
      });
    });
};
