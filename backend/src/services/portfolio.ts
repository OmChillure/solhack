import { HttpError } from "../lib/errors";
import { TTL, type CoinGeckoClient } from "./coingecko";
import type { StockToken } from "./funds/market";
import type { JupiterClient, JupiterToken } from "./jupiter";

/* ── what the portfolio page gets ── */

export type HoldingKind = "stock" | "cash" | "crypto";

export interface Holding {
  mint: string;
  symbol: string;
  name: string;
  /** CoinGecko id, for the chart's price history (stock tokens). */
  coinId: string | null;
  icon: string | null;
  kind: HoldingKind;
  /** For stock tokens: the share's ticker and the token's issuer. */
  ticker: string | null;
  issuer: string | null;
  amount: number;
  price: number | null;
  value: number;
  change24h: number | null;
}

/** One Tape fund the user holds: the stock tokens bought for it, valued at today's prices. */
export interface FundHolding {
  slug: string;
  name: string;
  value: number;
  /** Value-weighted 24h change of its tokens. */
  change24h: number | null;
  /** Value minus the USDC put in (net of sales). */
  pnl: number | null;
  holdings: { mint: string; symbol: string; coinId: string | null; amount: number; value: number; change24h: number | null }[];
}

/** A fund position as stored: raw token amounts by mint. */
export interface PositionInput {
  slug: string;
  name: string;
  units: Record<string, string>;
  netDepositUsd: number;
}

/** One token account balance, as the browser read it from Solana. */
export interface WalletBalance {
  mint: string;
  /** Raw amount, base units. */
  amount: string;
  decimals: number;
}

export interface Portfolio {
  wallet: string;
  updatedAt: string;
  /** Stocks, funds and cash. Other crypto (SOL and the rest) is listed but not counted. */
  totalValue: number;
  /** Dollar change of today's holdings over 24 hours, and as a percentage. */
  change24h: { usd: number; pct: number | null };
  /** Tokens held directly; the part of a token that belongs to a fund is in `funds` instead. */
  holdings: Holding[];
  funds: FundHolding[];
  /** Tokens left out: worth less than a cent, or with no price (spam airdrops, mostly). */
  hidden: number;
}

/** Dollar stablecoins count as cash: USDC, USDT, PYUSD. */
const CASH_MINTS = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
]);
const MIN_VALUE_USD = 0.01;
/** Native SOL as the browser reports it; Jupiter prices it as wrapped SOL. */
export const NATIVE_SOL = "11111111111111111111111111111111";
const WSOL = "So11111111111111111111111111111111111111112";

/* Jupiter prices, shared by every user for a short while so a busy page doesn't hit Jupiter's limit. */
const PRICE_TTL_MS = 30_000;
const priceCaches = new WeakMap<JupiterClient, Map<string, { at: number; token: JupiterToken | null }>>();

export async function cachedTokens(jupiter: JupiterClient, mints: string[]): Promise<Map<string, JupiterToken>> {
  let cache = priceCaches.get(jupiter);
  if (!cache) priceCaches.set(jupiter, (cache = new Map()));
  const now = Date.now();
  const missing = mints.filter((m) => {
    const hit = cache!.get(m);
    return !hit || now - hit.at > PRICE_TTL_MS;
  });
  if (missing.length) {
    const fresh = await jupiter.tokens(missing);
    for (const m of missing) cache.set(m, { at: now, token: fresh.get(m) ?? null });
  }
  const out = new Map<string, JupiterToken>();
  for (const m of mints) {
    const t = cache.get(m)?.token;
    if (t) out.set(m, t);
  }
  return out;
}

/**
 * The wallet's holdings at today's prices. The balances come from the browser, which reads them
 * straight from Solana (so a trade shows up at once); prices and 24h changes come from Jupiter;
 * stock tokens are recognised by mint from the stock token list.
 */
export async function loadPortfolio(opts: {
  jupiter: JupiterClient;
  wallet: string;
  balances: WalletBalance[];
  stockTokens: (mints: string[]) => Promise<Map<string, StockToken>>;
  positions?: PositionInput[];
}): Promise<Portfolio> {
  const held = opts.balances.filter((b) => b.amount !== "0" && /^\d+$/.test(b.amount));
  const priceMint = (m: string) => (m === NATIVE_SOL ? WSOL : m);
  const [prices, stocks] = await Promise.all([cachedTokens(opts.jupiter, held.map((b) => priceMint(b.mint))), opts.stockTokens(held.map((b) => b.mint))]);

  const holdings: Holding[] = [];
  for (const b of held) {
    const t = prices.get(priceMint(b.mint));
    const stock = stocks.get(b.mint);
    const amount = Number(b.amount) / 10 ** b.decimals;
    const price = t?.usdPrice ?? null;
    const value = price === null ? 0 : amount * price;
    if (value < MIN_VALUE_USD) continue;
    holdings.push({
      mint: b.mint,
      symbol: t?.symbol ?? stock?.symbol ?? b.mint.slice(0, 4),
      name: stock?.name ?? t?.name ?? t?.symbol ?? "Unknown token",
      coinId: stock?.coinId ?? null,
      icon: stock?.icon ?? t?.icon ?? null,
      kind: stock ? "stock" : CASH_MINTS.has(b.mint) ? "cash" : "crypto",
      ticker: stock?.ticker ?? null,
      issuer: stock?.issuer ?? null,
      amount,
      price,
      value,
      change24h: CASH_MINTS.has(b.mint) ? 0 : (t?.stats24h?.priceChange ?? null),
    });
  }
  holdings.sort((a, b) => b.value - a.value);

  const decimals = new Map(held.map((b) => [b.mint, b.decimals]));
  const { direct, funds } = splitFunds(holdings, decimals, opts.positions ?? []);

  // Yesterday's value of a holding is value / (1 + change).
  const moved = (value: number, pct: number | null) => (pct === null ? 0 : value - value / (1 + pct / 100));
  const counted = direct.filter((h) => h.kind !== "crypto");
  const totalValue = counted.reduce((s, h) => s + h.value, 0) + funds.reduce((s, f) => s + f.value, 0);
  const change =
    counted.reduce((s, h) => s + moved(h.value, h.change24h), 0) + funds.reduce((s, f) => s + f.holdings.reduce((a, h) => a + moved(h.value, h.change24h), 0), 0);
  const before = totalValue - change;

  return {
    wallet: opts.wallet,
    updatedAt: new Date().toISOString(),
    totalValue,
    change24h: { usd: change, pct: before > 0 ? (change / before) * 100 : null },
    holdings: direct,
    funds,
    hidden: held.length - holdings.length,
  };
}

/**
 * Moves the tokens that belong to the user's funds out of the wallet's holdings and into one line
 * per fund. A fund never claims more of a token than the wallet holds.
 */
function splitFunds(holdings: Holding[], decimals: Map<string, number>, positions: PositionInput[]) {
  const left = new Map(holdings.map((h) => [h.mint, { ...h }]));
  const funds: FundHolding[] = [];
  for (const p of positions) {
    const parts: FundHolding["holdings"] = [];
    for (const [mint, raw] of Object.entries(p.units)) {
      const h = left.get(mint);
      if (!h || !h.amount) continue;
      const amount = Math.min(h.amount, Number(raw) / 10 ** (decimals.get(mint) ?? 0));
      const value = h.value * (amount / h.amount);
      parts.push({ mint, symbol: h.symbol, coinId: h.coinId, amount, value, change24h: h.change24h });
      h.amount -= amount;
      h.value -= value;
    }
    if (!parts.length) continue;
    const value = parts.reduce((s, x) => s + x.value, 0);
    const weighted = parts.filter((x) => x.change24h !== null);
    const wv = weighted.reduce((s, x) => s + x.value, 0);
    funds.push({
      slug: p.slug,
      name: p.name,
      value,
      change24h: wv > 0 ? weighted.reduce((s, x) => s + x.change24h! * x.value, 0) / wv : null,
      pnl: value - p.netDepositUsd,
      holdings: parts.sort((a, b) => b.value - a.value),
    });
  }
  const direct = [...left.values()].filter((h) => h.value >= MIN_VALUE_USD);
  return { direct, funds: funds.sort((a, b) => b.value - a.value) };
}

/* ── value over time ── */

/** "max" is the whole history: from when the biggest holdings first have a price. */
export const CHART_DAYS = ["1", "7", "30", "90", "180", "365", "max"] as const;

const DAY = 86_400_000;
/** Holdings charted from their own price history; the rest are counted at today's value. */
const MAX_CHARTED = 25;
/** A holding at least this big decides where the chart starts: smaller ones younger than the range are held flat. */
const START_WEIGHT = 0.05;

const stepFor = (days: number) => (days <= 1 ? 15 * 60_000 : days <= 7 ? 3_600_000 : days <= 30 ? 4 * 3_600_000 : days <= 90 ? 12 * 3_600_000 : DAY);

/** The price at or before `t`, from a series sorted by time (null before the series starts). */
function priceAt(series: [number, number][], t: number, from: { i: number }): number | null {
  while (from.i + 1 < series.length && series[from.i + 1]![0] <= t) from.i++;
  const p = series[from.i];
  return p && p[0] <= t ? p[1] : null;
}

export interface ValueHistory {
  series: [number, number][];
  /** Share of today's value that is cash or has price history (the rest is counted at today's value). */
  coverage: number;
}

/**
 * What today's holdings were worth over the last `days`: each token's amount times its price at
 * the time, from CoinGecko's price history. Cash and tokens without a history count at today's
 * value. It ends at today's total.
 */
/** What a chart covers: everything counted, the stocks held directly, or the funds. */
export const CHART_SCOPES = ["all", "stocks", "funds"] as const;
export type ChartScope = (typeof CHART_SCOPES)[number];

export async function valueHistory(cg: CoinGeckoClient, p: Portfolio, days: number | "max", scope: ChartScope = "all"): Promise<ValueHistory> {
  const now = Date.now();

  // What the scope counts (merged by token): direct holdings other than crypto (stocks only: no
  // cash either), and every fund's tokens.
  const items = new Map<string, { coinId: string | null; amount: number; value: number; kind: HoldingKind }>();
  const add = (mint: string, x: { coinId: string | null; amount: number; value: number; kind: HoldingKind }) => {
    const cur = items.get(mint);
    if (cur) (cur.amount += x.amount), (cur.value += x.value);
    else items.set(mint, { ...x });
  };
  if (scope !== "funds") for (const h of p.holdings) if (h.kind === "stock" || (scope === "all" && h.kind === "cash")) add(h.mint, h);
  if (scope !== "stocks") for (const f of p.funds) for (const h of f.holdings) add(h.mint, { ...h, kind: "stock" });
  const all = [...items.values()].sort((a, b) => b.value - a.value);
  const total = all.reduce((s, h) => s + h.value, 0);
  if (total <= 0) return { series: [], coverage: 0 };

  const candidates = all.filter((h) => h.coinId && h.kind !== "cash").slice(0, MAX_CHARTED);
  const charts = await Promise.all(
    candidates.map(async (h) => {
      try {
        const res = await cg.get<{ prices: [number, number][] }>(`/coins/${h.coinId}/market_chart`, { vs_currency: "usd", days }, TTL.slow);
        const prices = (res.prices ?? []).filter(([t, v]) => Number.isFinite(t) && v > 0);
        return prices.length >= 2 ? { h, prices } : null;
      } catch (err) {
        if (err instanceof HttpError && err.status === 404) return null;
        throw err;
      }
    }),
  );
  const charted = charts.filter((c) => c !== null);
  const chartedValue = charted.reduce((s, c) => s + c.h.value, 0);
  const flat = total - chartedValue;

  // Start where the big holdings all have a price; a small new token is held at its first price before that.
  const anchors = charted.filter((c) => c.h.value / total >= START_WEIGHT).map((c) => c.prices[0]![0]);
  const start = days === "max" ? (anchors.length ? Math.max(...anchors) : now - 365 * DAY) : Math.max(now - days * DAY, ...anchors);
  // The whole history is drawn in about 400 daily-or-wider steps.
  const step = days === "max" ? Math.max(DAY, Math.ceil((now - start) / 400 / DAY) * DAY) : stepFor(days);
  const cursors = charted.map(() => ({ i: 0 }));
  const series: [number, number][] = [];
  for (let t = start; t < now - step / 2; t += step) {
    let v = flat;
    charted.forEach((c, k) => {
      v += c.h.amount * (priceAt(c.prices, t, cursors[k]!) ?? c.prices[0]![1]);
    });
    series.push([t, v]);
  }
  series.push([now, total]);

  const cash = all.reduce((s, h) => s + (h.kind === "cash" ? h.value : 0), 0);
  return { series: series.length >= 2 ? series : [], coverage: (chartedValue + cash) / total };
}
