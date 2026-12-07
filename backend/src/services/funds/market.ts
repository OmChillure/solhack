import { HttpError } from "../../lib/errors";
import { TTL, type CoinGeckoClient } from "../coingecko";
import { USDC_MINT, type JupiterClient, type JupiterToken } from "../jupiter";
import { tickerKey } from "./sources";

/**
 * What can be bought on Solana, and how cheaply:
 *   - CoinGecko lists every token of the four issuers (one category each) with price and volume,
 *     and its coin list gives each token's Solana address. A handful of requests in all.
 *   - Jupiter (the router Tape swaps through, market makers included) quotes a $1,000 USDC buy of a
 *     token; what it delivers, valued at CoinGecko's price, gives the real cost. Quotes are spent
 *     only on stocks a fund wants, busiest token first, and cached for days.
 */

/** The Solana stock-token issuers we use, keyed by CoinGecko's category id. */
export const ISSUERS = {
  "xstocks-ecosystem": { id: "xstocks", label: "xStocks" },
  "backpack-securities-ecosystem": { id: "backpack", label: "Backpack Securities" },
  "securitize-ecosystem": { id: "securitize", label: "Securitize" },
  "ondo-tokenized-assets": { id: "ondo", label: "Ondo Global Markets" },
} as const;

export type IssuerId = (typeof ISSUERS)[keyof typeof ISSUERS]["id"];

/** One issuer's token for a stock, on Solana, with the last Jupiter buy check. */
export interface StockToken {
  /** Ticker key of the stock it tracks ("BRKB"). */
  key: string;
  ticker: string;
  issuer: IssuerId;
  /** CoinGecko coin id of this token (for its price). */
  coinId: string;
  mint: string;
  symbol: string;
  name: string;
  icon: string | null;
  /** 24h trading volume on CoinGecko, in dollars. */
  volume24h: number | null;
  /** From Jupiter, looked up once. */
  decimals: number | null;
  /** Cost of a $1,000 buy through Jupiter, in percent (price impact + fees). Null until checked. */
  cost1k: number | null;
  /** False when Jupiter can't fill a $1,000 buy. Null until checked. */
  routable: boolean | null;
  checkedAt: Date | null;
}

/** A token as the daily list refresh finds it (before any lookup or buy check). */
export type ListedToken = Omit<StockToken, "decimals" | "cost1k" | "routable" | "checkedAt">;

/** Stocks we know tokens for, by ticker key. */
export type Market = Map<string, StockToken[]>;

/** USD price and 24h percent change per CoinGecko coin id. */
export type Prices = Map<string, { usd: number; change24h: number | null }>;

/** Buy size the cost check quotes, in dollars. */
export const CHECK_USD = 1_000;

/** The stock a token tracks, from its symbol: xStocks add "x" (NVDAx), Ondo adds "on" (NVDAon). */
export function tickerOf(issuer: IssuerId, symbol: string): string {
  const s = symbol.toUpperCase();
  if (issuer === "xstocks") return s.replace(/X$/, "");
  if (issuer === "ondo") return s.replace(/ON$/, "");
  return s;
}

/** "NVIDIA xStock", "Circle Internet Group (Ondo Tokenized Stock)" → the company's name. */
export const companyName = (name: string) =>
  name
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+xStock$/i, "")
    .trim();

interface CategoryRow {
  id: string;
  symbol: string;
  name: string;
  image?: string | null;
  current_price?: number | null;
  price_change_percentage_24h?: number | null;
  total_volume?: number | null;
}

/** Every Solana token of the four issuers, with live prices. About six requests. */
export async function fetchUniverse(cg: CoinGeckoClient): Promise<{ tokens: ListedToken[]; prices: Prices }> {
  const coins = await cg.get<{ id: string; platforms?: Record<string, string | null> }[]>("/coins/list", { include_platform: true }, TTL.static);
  const solana = new Map(coins.flatMap((c) => (c.platforms?.solana ? [[c.id, c.platforms.solana] as const] : [])));
  const tokens: ListedToken[] = [];
  const prices: Prices = new Map();

  for (const [category, { id: issuer }] of Object.entries(ISSUERS)) {
    for (let page = 1; page <= 10; page++) {
      const rows = await cg.get<CategoryRow[]>("/coins/markets", { vs_currency: "usd", category, per_page: 250, page }, TTL.market);
      for (const r of rows) {
        const mint = solana.get(r.id);
        if (!mint) continue;
        const ticker = tickerOf(issuer, r.symbol);
        tokens.push({
          key: tickerKey(ticker),
          ticker,
          issuer,
          coinId: r.id,
          mint,
          symbol: issuer === "xstocks" ? `${ticker}x` : issuer === "ondo" ? `${ticker}on` : ticker,
          name: companyName(r.name),
          icon: r.image ?? null,
          volume24h: r.total_volume ?? null,
        });
        if (typeof r.current_price === "number") prices.set(r.id, { usd: r.current_price, change24h: r.price_change_percentage_24h ?? null });
      }
      if (rows.length < 250) break;
    }
  }
  // A mint listed twice (it happens across categories) is kept once.
  const seen = new Set<string>();
  return { tokens: tokens.filter((t) => !seen.has(t.mint) && seen.add(t.mint)), prices };
}

/** USD price and 24h change per CoinGecko coin id, 100 coins a request. */
export async function coinPrices(cg: CoinGeckoClient, coinIds: string[]): Promise<Prices> {
  const ids = [...new Set(coinIds)].sort();
  const out: Prices = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const rows = await cg.get<CategoryRow[]>("/coins/markets", { vs_currency: "usd", ids: ids.slice(i, i + 100).join(","), per_page: 100 }, TTL.market);
    for (const r of rows) {
      if (typeof r.current_price === "number") out.set(r.id, { usd: r.current_price, change24h: r.price_change_percentage_24h ?? null });
    }
  }
  return out;
}

export interface PeriodReturns {
  coinId: string;
  change30d: number | null;
  change90d: number | null;
  change180d: number | null;
  change365d: number | null;
}

const DAY_MS = 86_400_000;

/**
 * Percent change from `days` ago to the last price, from a daily price series. Null when the series
 * starts after that day (the token wasn't trading yet).
 */
export function changeOver(prices: [number, number][], days: number): number | null {
  const last = prices.at(-1);
  if (!last || last[1] <= 0) return null;
  const target = last[0] - days * DAY_MS;
  const start = prices.find(([t]) => t >= target - DAY_MS);
  if (!start || start[0] > target + 3 * DAY_MS || start[1] <= 0) return null;
  return (last[1] / start[1] - 1) * 100;
}

/** Oldest issuers first: xStocks launched in mid-2025, Securitize's prices barely update. */
const HISTORY_ORDER: IssuerId[] = ["xstocks", "ondo", "backpack", "securitize"];

/**
 * A stock's 1, 3, 6 and 12-month price change. Every issuer's token tracks the same share, so the
 * history comes from the one trading longest: tokens are tried oldest issuer first until one covers
 * a year. Null when no token has the history.
 */
export async function stockReturns(cg: CoinGeckoClient, tokens: StockToken[]): Promise<PeriodReturns | null> {
  const ordered = [...tokens].sort((a, b) => HISTORY_ORDER.indexOf(a.issuer) - HISTORY_ORDER.indexOf(b.issuer));
  let best: PeriodReturns | null = null;
  for (const t of ordered) {
    let prices: [number, number][];
    try {
      prices = (await cg.get<{ prices: [number, number][] }>(`/coins/${t.coinId}/market_chart`, { vs_currency: "usd", days: 400, interval: "daily" }, TTL.slow)).prices ?? [];
    } catch (err) {
      if (err instanceof HttpError && err.status === 404) continue;
      throw err;
    }
    const r: PeriodReturns = {
      coinId: t.coinId,
      change30d: changeOver(prices, 30),
      change90d: changeOver(prices, 90),
      change180d: changeOver(prices, 180),
      change365d: changeOver(prices, 365),
    };
    if (r.change365d !== null) return r;
    const known = (x: PeriodReturns | null) => (x ? [x.change30d, x.change90d, x.change180d, x.change365d].filter((v) => v !== null).length : -1);
    if (known(r) > known(best)) best = r;
  }
  return best;
}

/** For one stock: the token to hold, or why there isn't one. */
export type Choice = { token: StockToken } | { reason: "no-token" | "no-route" | "costly" | "unchecked" };

/** Of a stock's tokens (one per issuer), the cheapest one Jupiter can buy within `maxCostPct`. */
export function pickToken(tokens: StockToken[] | undefined, maxCostPct: number): Choice {
  if (!tokens?.length) return { reason: "no-token" };
  const ok = tokens.filter((t) => t.routable && t.cost1k !== null && t.cost1k <= maxCostPct).sort((a, b) => a.cost1k! - b.cost1k!);
  if (ok[0]) return { token: ok[0] };
  if (tokens.some((t) => t.routable === null)) return { reason: "unchecked" };
  if (tokens.some((t) => t.routable)) return { reason: "costly" };
  return { reason: "no-route" };
}

/** The order to quote a stock's tokens in, so the first buyable one usually comes early: busiest first. */
export const quoteOrder = (tokens: StockToken[]): StockToken[] => [...tokens].sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));

/**
 * Checks buys through Jupiter at half its rate limit (0.5 a second without a key, 1 with a free
 * one), leaving the other half for users' swaps. When Jupiter keeps rate-limiting, the checker
 * gives up for this run (`exhausted`) and the rest wait for the next one.
 */
export class BuyChecker {
  exhausted = false;
  private last = 0;

  constructor(
    private readonly jupiter: JupiterClient,
    private readonly opts: { gapMs?: number; backoffMs?: number } = {},
  ) {}

  /** Decimals and other facts for the tokens Jupiter knows; one paced request per 100 mints. */
  async tokens(mints: string[]): Promise<Map<string, JupiterToken>> {
    const out = new Map<string, JupiterToken>();
    for (let i = 0; i < mints.length; i += 100) {
      for (const [mint, t] of await this.paced(() => this.jupiter.tokens(mints.slice(i, i + 100)))) out.set(mint, t);
    }
    return out;
  }

  /**
   * Cost of a $1,000 USDC buy in percent: what Jupiter delivers, valued at the token's CoinGecko
   * price (Jupiter's own USD value when there's no price). Null when nothing fills the buy.
   */
  async cost(token: { mint: string; decimals: number }, price: number | null): Promise<number | null> {
    try {
      const q = await this.paced(() => this.jupiter.order({ inputMint: USDC_MINT, outputMint: token.mint, amount: String(CHECK_USD * 1e6) }));
      const received = Number(q.outAmount) / 10 ** token.decimals;
      const value = price !== null ? received * price : (q.outUsdValue ?? NaN);
      const paid = q.inUsdValue || CHECK_USD;
      if (!Number.isFinite(value) || value <= 0) return null;
      return Math.max(0, (1 - value / paid) * 100);
    } catch (err) {
      if (err instanceof HttpError && (err.status === 404 || err.status === 400)) return null; // no route / unknown token
      throw err;
    }
  }

  /** One Jupiter call at the checker's pace, backing off on 429; after three, `exhausted`. */
  private async paced<T>(call: () => Promise<T>): Promise<T> {
    const gap = this.opts.gapMs ?? (this.jupiter.hasApiKey ? 2_000 : 4_000);
    for (let attempt = 0; attempt < 3; attempt++) {
      const wait = this.last + gap - Date.now();
      if (wait > 0) await Bun.sleep(wait);
      this.last = Date.now();
      try {
        return await call();
      } catch (err) {
        if (!(err instanceof HttpError && err.status === 429)) throw err;
        await Bun.sleep((this.opts.backoffMs ?? 20_000) * (attempt + 1));
      }
    }
    this.exhausted = true;
    throw new HttpError(429, "RATE_LIMITED", "Jupiter kept rate-limiting");
  }
}
