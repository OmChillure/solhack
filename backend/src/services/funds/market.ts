import { HttpError } from "../../lib/errors";
import { TTL, type CoinGeckoClient } from "../coingecko";
import { USDC_MINT, type JupiterClient, type JupiterToken } from "../jupiter";
import type { TiingoClient } from "../tiingo";
import { tickerKey } from "./sources";

/**
 * What can be bought on Solana, and how cheaply:
 *   - CoinGecko lists the four issuers' tokens (one category each) with price and volume, and its
 *     coin list gives each token's Solana address. Jupiter's verified list adds the issuers' tokens
 *     CoinGecko's categories miss; most of those CoinGecko still knows by address, the rest are
 *     priced by Jupiter.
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
  /** CoinGecko coin id of this token (for its price and history). Null when CoinGecko doesn't list it: Jupiter prices it. */
  coinId: string | null;
  mint: string;
  symbol: string;
  name: string;
  icon: string | null;
  /** 24h trading volume (CoinGecko's, or Jupiter's for a token CoinGecko doesn't list), in dollars. */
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

/** USD price and 24h percent change, by `priceKey`. */
export type Prices = Map<string, { usd: number; change24h: number | null }>;

/** Where a token's price is kept: its CoinGecko id, or its mint when only Jupiter prices it. */
export const priceKey = (t: { coinId: string | null; mint: string }) => t.coinId ?? t.mint;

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
    .replace(/\s+-\s+Backpack Securities$/i, "")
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

/** The issuers Jupiter tags (Securitize's tokens are untagged) and the suffix their symbols carry. */
const JUPITER_ISSUERS = [
  { issuer: "xstocks", suffix: /x$/i },
  { issuer: "ondo", suffix: /on$/i },
  { issuer: "backpack", suffix: /$/ },
] as const satisfies { issuer: IssuerId; suffix: RegExp }[];

/**
 * Every Solana token of the four issuers, with live prices: CoinGecko's categories first, then
 * Jupiter's verified list for the rest. Both lists are needed: a failure throws, and the job keeps
 * the last good list rather than dropping tokens for a day.
 */
export async function fetchUniverse(cg: CoinGeckoClient, jupiter: JupiterClient): Promise<{ tokens: ListedToken[]; prices: Prices }> {
  const coins = await cg.get<{ id: string; platforms?: Record<string, string | null> }[]>("/coins/list", { include_platform: true }, TTL.static);
  const solana = new Map(coins.flatMap((c) => (c.platforms?.solana ? [[c.id, c.platforms.solana] as const] : [])));
  const coinOf = new Map([...solana].map(([id, mint]) => [mint, id]));
  const tokens: ListedToken[] = [];
  const prices: Prices = new Map();
  const seen = new Set<string>(); // a mint listed twice (it happens across categories) is kept once

  for (const [category, { id: issuer }] of Object.entries(ISSUERS)) {
    for (let page = 1; page <= 10; page++) {
      const rows = await cg.get<CategoryRow[]>("/coins/markets", { vs_currency: "usd", category, per_page: 250, page }, TTL.market);
      for (const r of rows) {
        const mint = solana.get(r.id);
        if (!mint || seen.has(mint)) continue;
        seen.add(mint);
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

  for (const j of await jupiter.verified()) {
    const match = JUPITER_ISSUERS.find((i) => j.tags?.includes(i.issuer));
    if (!match || seen.has(j.id) || !match.suffix.test(j.symbol)) continue;
    seen.add(j.id);
    const coinId = coinOf.get(j.id) ?? null;
    const ticker = tickerOf(match.issuer, j.symbol);
    const volume = (j.stats24h?.buyVolume ?? 0) + (j.stats24h?.sellVolume ?? 0);
    tokens.push({
      key: tickerKey(ticker),
      ticker,
      issuer: match.issuer,
      coinId,
      mint: j.id,
      symbol: j.symbol,
      name: companyName(j.name ?? j.symbol),
      icon: j.icon ?? null,
      volume24h: j.stats24h ? volume : null,
    });
    const key = priceKey({ coinId, mint: j.id });
    if (!prices.has(key) && typeof j.usdPrice === "number") prices.set(key, { usd: j.usdPrice, change24h: j.stats24h?.priceChange ?? null });
  }
  return { tokens, prices };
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

/** Live prices by `priceKey`: CoinGecko's where it lists the token, Jupiter's for the rest. */
export async function livePrices(cg: CoinGeckoClient, jupiter: JupiterClient, tokens: { coinId: string | null; mint: string }[]): Promise<Prices> {
  const out = await coinPrices(
    cg,
    tokens.flatMap((t) => (t.coinId ? [t.coinId] : [])),
  );
  const rest = tokens.filter((t) => !t.coinId).map((t) => t.mint);
  if (rest.length === 0) return out;
  try {
    for (const [mint, j] of await jupiter.tokens(rest)) {
      if (typeof j.usdPrice === "number") out.set(mint, { usd: j.usdPrice, change24h: j.stats24h?.priceChange ?? null });
    }
  } catch {
    // Those few tokens go unpriced; the rest still are.
  }
  return out;
}

export interface PeriodReturns {
  /** "stock": the share's own closing price (Tiingo); "token": its Solana tokens' price on CoinGecko. */
  source: "stock" | "token";
  /** The CoinGecko coin a token-based history came from. */
  coinId: string | null;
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

/**
 * A stock's 1, 3, 6 and 12-month change from its real closing price (Tiingo, adjusted for splits and
 * dividends), so a token launched last month doesn't hide a year of the stock's history. Null when
 * Tiingo doesn't have the stock, or its prices stopped more than ten days ago.
 */
export async function realReturns(tiingo: TiingoClient, ticker: string, now: Date): Promise<PeriodReturns | null> {
  const prices = await tiingo.daily(ticker, new Date(now.getTime() - 400 * DAY_MS).toISOString().slice(0, 10));
  const last = prices?.at(-1);
  if (!last || now.getTime() - last[0] > 10 * DAY_MS) return null;
  return {
    source: "stock",
    coinId: null,
    change30d: changeOver(prices!, 30),
    change90d: changeOver(prices!, 90),
    change180d: changeOver(prices!, 180),
    change365d: changeOver(prices!, 365),
  };
}

/** Oldest issuers first: xStocks launched in mid-2025, Securitize's prices barely update. */
const HISTORY_ORDER: IssuerId[] = ["xstocks", "ondo", "backpack", "securitize"];

/**
 * A stock's 1, 3, 6 and 12-month change from its tokens' price. Every issuer's token tracks the same share, so the
 * history comes from the one trading longest: tokens are tried oldest issuer first until one covers
 * a year. Null when no token has the history.
 */
export async function stockReturns(cg: CoinGeckoClient, tokens: StockToken[]): Promise<PeriodReturns | null> {
  const ordered = [...tokens].sort((a, b) => HISTORY_ORDER.indexOf(a.issuer) - HISTORY_ORDER.indexOf(b.issuer));
  let best: PeriodReturns | null = null;
  for (const t of ordered) {
    if (!t.coinId) continue; // history comes from CoinGecko only
    let prices: [number, number][];
    try {
      prices = (await cg.get<{ prices: [number, number][] }>(`/coins/${t.coinId}/market_chart`, { vs_currency: "usd", days: 400, interval: "daily" }, TTL.slow)).prices ?? [];
    } catch (err) {
      if (err instanceof HttpError && err.status === 404) continue;
      throw err;
    }
    const r: PeriodReturns = {
      source: "token",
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
   * Cost of a $1,000 USDC buy in percent: what Jupiter delivers against what was paid, in Jupiter's
   * own dollar values. Null when nothing fills the buy.
   *
   * Not the raw amount times CoinGecko's price: stock tokens carry an on-chain multiplier (dividends
   * reinvested, splits), and CoinGecko prices xStocks per displayed token but Ondo per raw one, so
   * NFLXx (×10 after its split) would look 90% dear. CoinGecko's price is used only when Jupiter gives
   * no dollar value.
   */
  async cost(token: { mint: string; decimals: number }, price: number | null): Promise<number | null> {
    try {
      const q = await this.paced(() => this.jupiter.order({ inputMint: USDC_MINT, outputMint: token.mint, amount: String(CHECK_USD * 1e6) }));
      const value = q.outUsdValue ?? (price !== null ? (Number(q.outAmount) / 10 ** token.decimals) * price : NaN);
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
