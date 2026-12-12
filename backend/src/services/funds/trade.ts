import type { FundLeg } from "../../db/schema";
import { HttpError } from "../../lib/errors";
import { SOL_MINT, USDC_MINT, type JupiterClient, type JupiterOrder } from "../jupiter";

/**
 * Buying, selling and rebalancing a Tape fund: one Jupiter order per holding, all for the user's
 * own wallet. Jupiter has no basket order and its market-maker fills (most stock tokens) can't be
 * packed into shared transactions, so a fund trade is a set of single swaps signed together.
 */

export const TRADE = {
  /**
   * A swap that would lose more than this share of its value (fee and spread; the refundable
   * token-account deposit aside) is not sent. When no market maker quotes a stock, Jupiter falls
   * back to thin on-chain pools that can lose most of the trade.
   */
  maxLoss: 0.015,
  /**
   * The most a user may accept when they choose to trade a stock anyway after seeing its worse
   * price. Above it the swap is never sent: a near-empty pool can take most of the trade.
   */
  hardMaxLoss: 0.1,
  /** Smallest swap, in USDC base units ($1): below it the spread eats the trade. */
  minLegRaw: 1_000_000n,
  /** Rebalance moves smaller than this many dollars are left alone. */
  minRebalanceUsd: 1,
  /** Jupiter calls in flight at once. */
  concurrency: 4,
} as const;

export interface Holding {
  mint: string;
  ticker: string;
  /** Share of the fund, 0–1. */
  weight: number;
}

export interface LegSpec {
  mint: string;
  ticker: string;
  side: "buy" | "sell";
  /** Raw amount of the input token (USDC for a buy, the stock token for a sell). */
  amount: bigint;
}

/**
 * Splits a USDC amount across the holdings by weight. Holdings whose share would come out under
 * $1 are dropped and their weight spread over the rest; rounding dust goes to the largest.
 */
export function planBuy(holdings: Holding[], amount: bigint): LegSpec[] {
  let kept = holdings.filter((h) => h.weight > 0).sort((a, b) => b.weight - a.weight);
  while (kept.length) {
    const total = kept.reduce((s, h) => s + h.weight, 0);
    const legs = kept.map((h) => ({ h, amount: BigInt(Math.floor((Number(amount) * h.weight) / total)) }));
    const smallest = legs.at(-1)!;
    if (smallest.amount < TRADE.minLegRaw && kept.length > 1) {
      kept = kept.slice(0, -1);
      continue;
    }
    if (smallest.amount < TRADE.minLegRaw) break;
    legs[0]!.amount += amount - legs.reduce((s, l) => s + l.amount, 0n);
    return legs.map(({ h, amount }) => ({ mint: h.mint, ticker: h.ticker, side: "buy" as const, amount }));
  }
  throw new HttpError(400, "BAD_REQUEST", "That amount is too small to buy this fund");
}

/** Sells `fraction` (0–1] of every token the position holds; 1 sells all of it. */
export function planSell(units: Record<string, string>, tickers: Map<string, string>, fraction: number): LegSpec[] {
  const legs: LegSpec[] = [];
  for (const [mint, raw] of Object.entries(units)) {
    const held = BigInt(raw);
    const amount = fraction >= 1 ? held : (held * BigInt(Math.round(fraction * 1_000_000))) / 1_000_000n;
    if (amount > 0n) legs.push({ mint, ticker: tickers.get(mint) ?? mint.slice(0, 4), side: "sell", amount });
  }
  if (!legs.length) throw new HttpError(400, "BAD_REQUEST", "Nothing to sell in this fund");
  return legs;
}

export interface Priced {
  /** Dollars per raw unit. */
  usdPerRaw: number;
}

/**
 * What a rebalance should trade: sell what is over its target weight (and everything the fund no
 * longer holds), then buy what is under, in dollars. Buys get scaled to what the sells bring in.
 */
export function planRebalance(
  units: Record<string, string>,
  prices: Map<string, Priced>,
  holdings: Holding[],
): { sells: LegSpec[]; buys: { mint: string; ticker: string; usd: number }[]; valueUsd: number } {
  const value = new Map<string, number>();
  for (const [mint, raw] of Object.entries(units)) {
    const p = prices.get(mint);
    if (p) value.set(mint, Number(raw) * p.usdPerRaw);
  }
  const total = [...value.values()].reduce((s, v) => s + v, 0);
  const target = new Map(holdings.map((h) => [h.mint, h.weight * total]));
  const tickers = new Map(holdings.map((h) => [h.mint, h.ticker]));

  const sells: LegSpec[] = [];
  for (const [mint, v] of value) {
    const over = v - (target.get(mint) ?? 0);
    if (over < TRADE.minRebalanceUsd) continue;
    const raw = BigInt(units[mint]!);
    const amount = target.has(mint) ? BigInt(Math.floor(Number(raw) * (over / v))) : raw;
    if (amount > 0n) sells.push({ mint, ticker: tickers.get(mint) ?? mint.slice(0, 4), side: "sell", amount });
  }

  const buys = holdings
    .map((h) => ({ mint: h.mint, ticker: h.ticker, usd: (target.get(h.mint) ?? 0) - (value.get(h.mint) ?? 0) }))
    .filter((b) => b.usd >= TRADE.minRebalanceUsd);

  return { sells, buys, valueUsd: total };
}

/** Dollars per raw unit for each mint, from Jupiter's token list. */
export async function pricesFor(jupiter: JupiterClient, mints: string[]): Promise<Map<string, Priced>> {
  const out = new Map<string, Priced>();
  if (!mints.length) return out;
  for (const [mint, t] of await jupiter.tokens(mints)) if (t.usdPrice) out.set(mint, { usdPerRaw: t.usdPrice / 10 ** t.decimals });
  return out;
}

/** Runs `fn` over `items` with at most `limit` in flight, keeping order. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** One order, retried twice: market makers sometimes don't answer the first request. */
async function orderWithRetry(jupiter: JupiterClient, p: Parameters<JupiterClient["order"]>[0]): Promise<JupiterOrder> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await jupiter.order(p);
    } catch (err) {
      if (attempt >= 2) throw err;
      await sleep(err instanceof HttpError && err.status === 429 ? 1_500 : 600);
    }
  }
}

/** SOL's price in dollars, for valuing the token-account deposits Jupiter charges in lamports. */
export async function solUsd(jupiter: JupiterClient): Promise<number> {
  try {
    return (await jupiter.tokens([SOL_MINT])).get(SOL_MINT)?.usdPrice ?? 0;
  } catch {
    return 0; // deposits then count as loss, which only makes the guard stricter
  }
}

/**
 * Share of the trade's value an order loses to fee and spread, the refundable token-account
 * deposit aside. Null when Jupiter didn't price both sides.
 */
export function lossOf(o: JupiterOrder, solUsdPrice: number): number | null {
  const inUsd = o.inUsdValue ?? null;
  const outUsd = o.outUsdValue ?? null;
  if (inUsd === null || outUsd === null || inUsd <= 0) return null;
  const deposit = ((o.rentFeeLamports ?? 0) / 1e9) * solUsdPrice;
  return (inUsd - outUsd - deposit) / inUsd;
}

/**
 * Quotes every leg for `taker`, with a transaction to sign. Legs with no quote, a quote that
 * doesn't match the request, or a loss above `maxLoss` come back blocked, without one. A leg
 * blocked only for its loss, and within `TRADE.hardMaxLoss`, is marked overridable: quoted again
 * with that ceiling, it goes through.
 */
export async function quoteLegs(jupiter: JupiterClient, taker: string, specs: LegSpec[], maxLoss: number = TRADE.maxLoss): Promise<{ legs: FundLeg[]; transactions: Map<string, string> }> {
  const sol = await solUsd(jupiter);
  const transactions = new Map<string, string>();

  const legs = await mapLimit(specs, TRADE.concurrency, async (s): Promise<FundLeg> => {
    const inputMint = s.side === "buy" ? USDC_MINT : s.mint;
    const outputMint = s.side === "buy" ? s.mint : USDC_MINT;
    const base: FundLeg = {
      mint: s.mint,
      ticker: s.ticker,
      side: s.side,
      inputMint,
      outputMint,
      inAmount: s.amount.toString(),
      outAmount: "0",
      inUsd: null,
      outUsd: null,
      depositUsd: 0,
      requestId: null,
      status: "blocked",
    };
    let o: JupiterOrder;
    try {
      o = await orderWithRetry(jupiter, { inputMint, outputMint, amount: s.amount.toString(), taker });
    } catch (err) {
      return { ...base, reason: `No quote: ${message(err)}` };
    }

    const leg: FundLeg = {
      ...base,
      outAmount: o.outAmount,
      inUsd: o.inUsdValue ?? null,
      outUsd: o.outUsdValue ?? null,
      depositUsd: ((o.rentFeeLamports ?? 0) / 1e9) * sol,
      requestId: o.requestId,
    };
    if (!o.transaction) return { ...leg, reason: o.errorMessage ?? "Jupiter returned no transaction" };
    // The wallet signs whatever comes back: it must be the swap asked for.
    if (o.inputMint !== inputMint || o.outputMint !== outputMint || o.inAmount !== base.inAmount || !(BigInt(o.outAmount || "0") > 0n)) {
      return { ...leg, reason: "Jupiter's order doesn't match the swap requested" };
    }
    const loss = lossOf(o, sol);
    if (loss === null) return { ...leg, reason: "No price to check this swap against" };
    if (loss > maxLoss) return { ...leg, loss, overridable: loss <= TRADE.hardMaxLoss, reason: `Price ${(loss * 100).toFixed(1)}% worse than fair value right now` };

    transactions.set(o.requestId, o.transaction);
    return { ...leg, loss, status: "quoted" };
  });

  return { legs, transactions };
}

/** Sends the signed legs to Jupiter, in parallel. Legs without a signature stay as they were. */
export async function executeLegs(jupiter: JupiterClient, legs: FundLeg[], signed: Map<string, string>): Promise<FundLeg[]> {
  return mapLimit(legs, TRADE.concurrency, async (leg) => {
    const tx = leg.requestId ? signed.get(leg.requestId) : undefined;
    if (leg.status !== "quoted" || !tx) return leg;
    try {
      const r = await jupiter.execute(tx, leg.requestId!);
      if (r.status !== "Success") return { ...leg, status: "failed" as const, reason: r.error ?? "The swap failed", signature: r.signature };
      return {
        ...leg,
        status: "done" as const,
        signature: r.signature,
        inAmount: r.inputAmountResult ?? leg.inAmount,
        outAmount: r.outputAmountResult ?? leg.outAmount,
      };
    } catch (err) {
      return { ...leg, status: "failed" as const, reason: message(err) };
    }
  });
}

/** The position after the done legs: buys add the tokens received, sells take away the tokens sent. */
export function applyLegs(units: Record<string, string>, legs: FundLeg[]): { units: Record<string, string>; usdcIn: number; usdcOut: number } {
  const next = { ...units };
  let usdcIn = 0;
  let usdcOut = 0;
  for (const l of legs) {
    if (l.status !== "done") continue;
    const held = BigInt(next[l.mint] ?? "0");
    if (l.side === "buy") {
      next[l.mint] = (held + BigInt(l.outAmount)).toString();
      usdcIn += Number(l.inAmount) / 1e6;
    } else {
      const left = held - BigInt(l.inAmount);
      if (left > 0n) next[l.mint] = left.toString();
      else delete next[l.mint];
      usdcOut += Number(l.outAmount) / 1e6;
    }
  }
  return { units: next, usdcIn, usdcOut };
}

export const orderStatus = (legs: FundLeg[]) => {
  const tried = legs.filter((l) => l.status === "done" || l.status === "failed");
  const done = tried.filter((l) => l.status === "done").length;
  return done === 0 ? ("failed" as const) : done === legs.length ? ("done" as const) : ("partial" as const);
};
