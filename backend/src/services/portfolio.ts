import { HttpError } from "../lib/errors";
import { TTL, type CoinGeckoClient } from "./coingecko";
import type { StockToken } from "./funds/market";

/* ── CoinGecko's wallet endpoints (Analyst plan and up) ── */

type Num = string | number | null;

interface CgBalance {
  address: string;
  token_type: "native" | "spl" | "erc20";
  name: string;
  symbol: string;
  decimals: number;
  coingecko_coin_id: string | null;
  balance_raw: string;
  balance: string | null;
  price_usd: Num;
  value_usd: Num;
  h24_price_change_percentage: Num;
}

interface CgBalances {
  data: { attributes: { networks: { last_updated_at: string }[]; balances: CgBalance[] } };
}

interface CgTokenPnl {
  address: string;
  realized_pnl_usd: Num;
  unrealized_pnl_usd: Num;
  average_buy_price_usd: Num;
  total_buy_usd: Num;
}

interface CgPnl {
  data: { attributes: { total_realized_pnl_usd: Num; total_unrealized_pnl_usd: Num; token_stats: CgTokenPnl[] } };
}

interface CgMarket {
  id: string;
  image: string | null;
}

const num = (v: Num | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/* ── what the portfolio page gets ── */

export type HoldingKind = "stock" | "cash" | "crypto";

export interface Holding {
  mint: string;
  symbol: string;
  name: string;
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
  /** From the wallet's swaps (CoinGecko). Null for a token that was only ever sent in. */
  avgBuyPrice: number | null;
  unrealizedPnl: number | null;
  realizedPnl: number | null;
}

export interface Portfolio {
  wallet: string;
  updatedAt: string | null;
  totalValue: number;
  /** Dollar change of today's holdings over 24 hours, and as a percentage. */
  change24h: { usd: number; pct: number | null };
  /** All-time, from the wallet's swaps. Null when CoinGecko's PnL lookup failed. */
  pnl: { realized: number; unrealized: number } | null;
  holdings: Holding[];
  /** Tokens left out: worth less than a cent, or with no price (spam airdrops, mostly). */
  hidden: number;
}

/** Dollar stablecoins count as cash. */
const CASH_COINS = new Set(["usd-coin", "tether", "usds", "paypal-usd", "ethena-usde", "first-digital-usd", "dai", "global-dollar"]);
const MIN_VALUE_USD = 0.01;

/**
 * A Solana wallet's holdings with today's prices, and the all-time profit and loss of its swaps.
 * Stock tokens are recognised by mint from the funds' token list, which also fills in CoinGecko ids
 * the wallet lookup lacks.
 */
export async function loadPortfolio(
  cg: CoinGeckoClient,
  wallet: string,
  stockTokens: (mints: string[]) => Promise<Map<string, StockToken>>,
): Promise<Portfolio> {
  const [balances, pnl] = await Promise.all([
    cg.get<CgBalances>(`/onchain/wallets/${wallet}/balances`, { networks: "solana", per_page: 100 }, TTL.live),
    cg.get<CgPnl>(`/onchain/wallets/${wallet}/pnl`, { networks: "solana", per_page: 300 }, TTL.market).catch((err) => {
      if (err instanceof HttpError && err.status === 403) throw err; // the plan doesn't cover it: say so
      return null;
    }),
  ]);

  const attrs = balances.data.attributes;
  const priced = attrs.balances.filter((b) => (num(b.value_usd) ?? 0) >= MIN_VALUE_USD);
  const stocks = await stockTokens(priced.map((b) => b.address));
  const pnlByMint = new Map((pnl?.data.attributes.token_stats ?? []).map((t) => [t.address, t]));

  const holdings: Holding[] = priced.map((b) => {
    const stock = stocks.get(b.address);
    const coinId = b.coingecko_coin_id ?? stock?.coinId ?? null;
    const p = pnlByMint.get(b.address);
    const avgBuy = num(p?.average_buy_price_usd);
    return {
      mint: b.address,
      symbol: b.symbol,
      name: stock?.name ?? b.name,
      coinId,
      icon: stock?.icon ?? null,
      kind: stock ? "stock" : coinId && CASH_COINS.has(coinId) ? "cash" : "crypto",
      ticker: stock?.ticker ?? null,
      issuer: stock?.issuer ?? null,
      amount: num(b.balance) ?? Number(b.balance_raw) / 10 ** b.decimals,
      price: num(b.price_usd),
      value: num(b.value_usd)!,
      change24h: num(b.h24_price_change_percentage),
      avgBuyPrice: avgBuy && avgBuy > 0 ? avgBuy : null,
      unrealizedPnl: num(p?.unrealized_pnl_usd),
      realizedPnl: num(p?.realized_pnl_usd),
    };
  });
  holdings.sort((a, b) => b.value - a.value);

  const ids = [...new Set(holdings.flatMap((h) => (h.coinId ? [h.coinId] : [])))];
  if (ids.length) {
    const markets = await cg
      .get<CgMarket[]>("/coins/markets", { vs_currency: "usd", ids: ids.join(","), per_page: 250 }, TTL.slow)
      .catch(() => [] as CgMarket[]);
    const images = new Map(markets.map((m) => [m.id, m.image]));
    for (const h of holdings) h.icon = (h.coinId && images.get(h.coinId)) || h.icon;
  }

  const totalValue = holdings.reduce((s, h) => s + h.value, 0);
  // Yesterday's value of each holding is value / (1 + change).
  const change = holdings.reduce((s, h) => s + (h.change24h === null ? 0 : h.value - h.value / (1 + h.change24h / 100)), 0);
  const before = totalValue - change;

  return {
    wallet,
    updatedAt: attrs.networks[0]?.last_updated_at ?? null,
    totalValue,
    change24h: { usd: change, pct: before > 0 ? (change / before) * 100 : null },
    pnl: pnl
      ? { realized: num(pnl.data.attributes.total_realized_pnl_usd) ?? 0, unrealized: num(pnl.data.attributes.total_unrealized_pnl_usd) ?? 0 }
      : null,
    holdings,
    hidden: attrs.balances.length - priced.length,
  };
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
export async function valueHistory(cg: CoinGeckoClient, p: Portfolio, days: number | "max"): Promise<ValueHistory> {
  const now = Date.now();
  if (p.totalValue <= 0) return { series: [], coverage: 0 };

  const candidates = p.holdings.filter((h) => h.coinId && h.kind !== "cash").slice(0, MAX_CHARTED);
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
  const flat = p.totalValue - chartedValue;

  // Start where the big holdings all have a price; a small new token is held at its first price before that.
  const anchors = charted.filter((c) => c.h.value / p.totalValue >= START_WEIGHT).map((c) => c.prices[0]![0]);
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
  series.push([now, p.totalValue]);

  const cash = p.holdings.reduce((s, h) => s + (h.kind === "cash" ? h.value : 0), 0);
  return { series: series.length >= 2 ? series : [], coverage: (chartedValue + cash) / p.totalValue };
}
