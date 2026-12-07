import { pickToken, type IssuerId, type Market, type StockToken } from "./market";
import { ARK_FUNDS, tickerKey, type Snapshot, type Trade } from "./sources";

/**
 * Tape's funds: baskets of Solana stock tokens, built only from tokens that can actually be bought.
 *
 *   - "copy": one real fund's biggest holdings, weighted like the fund. Listed when enough of the
 *     fund trades on Solana for the copy to track it.
 *   - "blend": stocks ranked by their average weight across several fund portfolios ("books").
 *   - "buys": stocks ranked by what ARK and BlackRock added over the last week, in dollars.
 *
 * A stock that can't be bought is simply not in the basket: the next one in line takes its place
 * and the weights are spread over what is held. Everything here is pure: data in, weights out.
 */

export type FundCategory = "baseline" | "manager" | "sector" | "strategy" | "flow";

interface Base {
  slug: string;
  name: string;
  category: FundCategory;
  /** One line under the name. */
  tagline: string;
  /** The rule, in plain words. */
  rule: string;
  /** At most this many stocks. */
  maxNames: number;
  /** No stock above this share of the basket (0–1). */
  cap: number;
}

export interface CopyFund extends Base {
  kind: "copy";
  /** The fund copied. */
  source: string;
}

export interface BlendFund extends Base {
  kind: "blend";
  /** Portfolios to average; the funds in one book are pooled by dollar value. */
  books: { label: string; funds: string[] }[];
}

export interface BuysFund extends Base {
  kind: "buys";
  /** Look-back window, in days. */
  days: number;
}

export type FundDef = CopyFund | BlendFund | BuysFund;

/** The portfolios a basket ranks by. */
export const booksOf = (def: CopyFund | BlendFund) => (def.kind === "copy" ? [{ label: def.source, funds: [def.source] }] : def.books);

/** The funds a basket reads, for display. */
export const sourcesOf = (def: FundDef) => (def.kind === "buys" ? [...ARK_FUNDS, "DYNF"] : booksOf(def).flatMap((b) => b.funds));

const copy = (source: string, maxNames: number, cap: number, rest: Omit<CopyFund, "kind" | "source" | "maxNames" | "cap" | "rule"> & { what: string }): CopyFund => {
  const { what, ...base } = rest;
  return {
    ...base,
    kind: "copy",
    source,
    maxNames,
    cap,
    rule: `Copies ${what}'s ${maxNames} biggest holdings that can be bought on Solana, weighted like ${source}, no stock above ${Math.round(cap * 100)}%.`,
  };
};

/** In display order. When two baskets overlap too much, the one listed first stays. */
export const FUNDS: FundDef[] = [
  copy("IVV", 50, 0.1, { slug: "sp500-top-50", name: "S&P 500 Top 50", category: "baseline", tagline: "The 50 biggest US companies, weighted by size", what: "the S&P 500 (iShares IVV)" }),
  copy("ARKK", 30, 0.15, { slug: "ark-innovation", name: "ARK Innovation", category: "manager", tagline: "Cathie Wood's flagship disruptive-innovation fund", what: "ARK Innovation (ARKK)" }),
  copy("DYNF", 40, 0.1, { slug: "blackrock-rotation", name: "BlackRock Factor Rotation", category: "manager", tagline: "BlackRock's active fund that rotates between investing styles", what: "BlackRock's DYNF" }),
  {
    slug: "smart-money",
    kind: "blend",
    books: [
      { label: "ARK Invest", funds: ARK_FUNDS },
      { label: "BlackRock", funds: ["DYNF"] },
      { label: "Hedge funds", funds: ["GURU"] },
    ],
    name: "Smart Money Favorites",
    category: "manager",
    tagline: "What ARK, BlackRock and top hedge funds hold most",
    rule: "Each stock scores its average weight across three portfolios: ARK's ETFs together, BlackRock's active DYNF, and the hedge funds' picks in GURU. The top 20 that can be bought on Solana, weighted by score, no stock above 10%.",
    maxNames: 20,
    cap: 0.1,
  },
  copy("ARKF", 30, 0.15, { slug: "ark-fintech", name: "ARK Fintech", category: "manager", tagline: "ARK's bets on digital payments, crypto and online finance", what: "ARK Blockchain & Fintech (ARKF)" }),
  copy("ARKQ", 30, 0.15, { slug: "ark-robotics", name: "ARK Robotics & Autonomy", category: "manager", tagline: "Self-driving, robots, drones and space", what: "ARK Autonomous Tech & Robotics (ARKQ)" }),
  copy("XLK", 30, 0.2, { slug: "tech-leaders", name: "Tech Leaders", category: "sector", tagline: "The largest US technology companies", what: "the Technology Select Sector SPDR (XLK)" }),
  copy("SOXX", 30, 0.12, { slug: "semiconductors", name: "Semiconductors", category: "sector", tagline: "Chip makers behind the AI build-out", what: "iShares Semiconductor (SOXX)" }),
  copy("MTUM", 40, 0.1, { slug: "momentum", name: "Momentum Leaders", category: "strategy", tagline: "US stocks with the strongest recent price trends", what: "iShares MSCI USA Momentum (MTUM)" }),
  {
    slug: "smart-money-buys",
    kind: "buys",
    days: 7,
    name: "Smart Money Buys",
    category: "flow",
    tagline: "What ARK and BlackRock bought in the last week",
    rule: "Stocks ARK (from its daily trades) and BlackRock's DYNF (from its share counts) added to in the last 7 days. Bought by both ranks first, then by dollars. The top 15 that can be bought on Solana, weighted by dollars, no stock above 15%.",
    maxNames: 15,
    cap: 0.15,
  },
];

/** Listing rules. */
export const RULES = {
  /**
   * A copy fund needs at least this share of the real fund (by weight) to have a Solana token. The
   * eight copy funds sit at 74–92%; 70% keeps the ones near 75% from flickering day to day.
   */
  minCoverage: 0.7,
  /** A $1,000 buy through Jupiter may cost at most this many percent (price impact and fees). */
  maxCostPct: 2,
  /** No position smaller than this share of the basket (0–1). */
  minWeight: 0.005,
  /** A basket needs at least this share of its target size, and never fewer than `minNames`. */
  minFill: 0.4,
  minNames: 5,
  /** Two baskets sharing more than this much weight are duplicates; the later one is hidden. */
  maxOverlap: 0.7,
  /** Source data older than this many days means the issuer stopped publishing. */
  staleDays: 7,
} as const;

export const fundBySlug = (slug: string) => FUNDS.find((f) => f.slug === slug);

/* ── what a basket stores ── */

export interface BasketHolding {
  ticker: string;
  name: string;
  issuer: IssuerId;
  symbol: string;
  mint: string;
  coinId: string;
  icon: string | null;
  /** Share of the basket, 0–1. */
  weight: number;
  /** Its weight in the real fund (percent), its blended score, or the dollars bought. */
  sourceWeight: number | null;
  cost1k: number | null;
}

/** Something a source fund did: bought, sold, opened or closed a position. */
export interface FundMove {
  fund: string;
  date: string;
  ticker: string;
  name: string;
  kind: "new" | "exit" | "add" | "trim";
  /** Shares changed, when known. */
  shares: number | null;
  /** Percent of the fund the move was worth, when known. */
  percent: number | null;
}

/** How our basket changed against its previous version. */
export interface RebalanceMove {
  ticker: string;
  symbol: string;
  kind: "in" | "out" | "up" | "down";
  /** Weights 0–1; null when absent on that side. */
  from: number | null;
  to: number | null;
}

/* ── ranking ── */

/** A stock in line for a basket, best first. `score` is what it's weighted by. */
export interface Candidate {
  key: string;
  ticker: string;
  name: string;
  score: number;
}

const DAY = 86_400_000;
export const isStale = (asOf: string, now: Date) => (now.getTime() - Date.parse(asOf)) / DAY > RULES.staleDays;

/**
 * One portfolio from several funds: each fund's weights scaled by its dollar size (shares × price)
 * when every fund has prices, otherwise each fund counts equally. Weights come out in percent.
 */
export function pool(snaps: Snapshot[]): Map<string, { ticker: string; name: string; weight: number }> {
  const size = snaps.map((s) => s.holdings.reduce((a, h) => a + (h.shares ?? 0) * (h.price ?? 0), 0));
  const bySize = size.every((x) => x > 0);
  const total = bySize ? size.reduce((a, b) => a + b, 0) : snaps.length;
  const out = new Map<string, { ticker: string; name: string; weight: number }>();
  snaps.forEach((s, i) => {
    const share = (bySize ? size[i]! : 1) / total;
    const sum = s.holdings.reduce((a, h) => a + h.weight, 0) || 1;
    for (const h of s.holdings) {
      const key = tickerKey(h.ticker);
      const row = out.get(key) ?? { ticker: h.ticker, name: h.name, weight: 0 };
      row.weight += (h.weight / sum) * 100 * share;
      out.set(key, row);
    }
  });
  return out;
}

/**
 * "copy" and "blend" baskets: each stock's average weight across the books (0 where a book doesn't
 * hold it), best first; a copy has one book, so that's the fund's own weight. Stale funds are left
 * out; a book with no fresh fund doesn't count.
 */
export function rankHoldings(def: CopyFund | BlendFund, snaps: Map<string, Snapshot>, now: Date): { ranked: Candidate[]; asOf: string | null; used: string[] } {
  const books = booksOf(def)
    .map((b) => b.funds.flatMap((f) => (snaps.get(f) && !isStale(snaps.get(f)!.asOf, now) ? [snaps.get(f)!] : [])))
    .filter((b) => b.length > 0);
  const used = books.flat();
  const score = new Map<string, Candidate>();
  for (const book of books) {
    for (const [key, h] of pool(book)) {
      const c = score.get(key) ?? { key, ticker: h.ticker, name: h.name, score: 0 };
      c.score += h.weight / books.length;
      score.set(key, c);
    }
  }
  return {
    ranked: [...score.values()].sort((a, b) => b.score - a.score),
    asOf: used.reduce<string | null>((d, s) => (d === null || s.asOf > d ? s.asOf : d), null),
    used: used.map((s) => s.fund),
  };
}

/** Last-known price per ticker key, from any snapshot that has one. */
export function priceBook(snaps: Iterable<Snapshot>): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of snaps) for (const h of s.holdings) if (h.price && !out.has(tickerKey(h.ticker))) out.set(tickerKey(h.ticker), h.price);
  return out;
}

/**
 * "buys" baskets: dollars ARK put in over the window (sales count against), plus dollars of shares
 * DYNF added between two snapshots. Bought by both beats bought by one; then more dollars wins.
 */
export function rankBuys(arkTrades: Trade[], dynfNow: Snapshot | null, dynfBefore: Snapshot | null, prices: Map<string, number>): Candidate[] {
  const rows = new Map<string, { c: Candidate; ark: number; dynf: number }>();
  const row = (ticker: string, name: string) => {
    const key = tickerKey(ticker);
    const r = rows.get(key) ?? { c: { key, ticker, name, score: 0 }, ark: 0, dynf: 0 };
    rows.set(key, r);
    return r;
  };
  for (const t of arkTrades) {
    const price = prices.get(tickerKey(t.ticker));
    if (price) row(t.ticker, t.name).ark += (t.direction === "buy" ? 1 : -1) * t.shares * price;
  }
  if (dynfNow && dynfBefore) {
    const before = new Map(dynfBefore.holdings.map((h) => [tickerKey(h.ticker), h]));
    for (const h of dynfNow.holdings) {
      const added = (h.shares ?? 0) - (before.get(tickerKey(h.ticker))?.shares ?? 0);
      const price = h.price ?? prices.get(tickerKey(h.ticker));
      if (added > 0 && price) row(h.ticker, h.name).dynf += added * price;
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r.c, score: Math.max(0, r.ark) + r.dynf, both: r.ark > 0 && r.dynf > 0 }))
    .filter((c) => c.score > 0)
    .sort((a, b) => Number(b.both) - Number(a.both) || b.score - a.score)
    .map(({ both: _, ...c }) => c);
}

/* ── weights ── */

/**
 * Scale weights to sum to 1, then cap each at `cap`, handing the excess to the uncapped ones in
 * proportion. If the cap can't be met (too few names), falls back to equal weights.
 */
export function capWeights(raw: number[], cap: number): number[] {
  const n = raw.length;
  if (n === 0) return [];
  if (cap * n < 1) return raw.map(() => 1 / n);
  const total = raw.reduce((a, b) => a + Math.max(0, b), 0);
  const base = raw.map((x) => (total > 0 ? Math.max(0, x) / total : 1 / n));
  const capped = new Set<number>();
  let w = base;

  for (;;) {
    const before = capped.size;
    w.forEach((x, i) => x > cap + 1e-12 && capped.add(i));
    if (capped.size === before) return w;
    const room = 1 - capped.size * cap;
    const freeTotal = base.reduce((a, x, i) => a + (capped.has(i) ? 0 : x), 0);
    w = base.map((x, i) => (capped.has(i) ? cap : freeTotal > 0 ? (x / freeTotal) * room : room / (n - capped.size)));
  }
}

export interface BuiltBasket {
  holdings: BasketHolding[];
  /** Share of the ranking (for a copy: of the real fund, by weight) with a Solana token, 0–1. Null for "buys". */
  coverage: number | null;
  /** Share of the ranking the basket holds, 0–1. Null for "buys". */
  copied: number | null;
  /** Stocks in line that Jupiter hasn't checked yet (the basket may grow once it has). */
  unchecked: number;
}

/** Walk the ranking, keep the first `maxNames` stocks Jupiter can buy, weight them by score. */
export function fill(def: FundDef, ranked: Candidate[], market: Market): BuiltBasket {
  const picked: { c: Candidate; t: StockToken }[] = [];
  let unchecked = 0;
  for (const c of ranked) {
    if (picked.length >= def.maxNames) break;
    const choice = pickToken(market.get(c.key), RULES.maxCostPct);
    if ("token" in choice) picked.push({ c, t: choice.token });
    else if (choice.reason === "unchecked") unchecked++;
  }
  // Positions too small to matter are dropped (from the bottom) and the rest re-weighted.
  let weights = capWeights(
    picked.map((p) => p.c.score),
    def.cap,
  );
  while (picked.length > RULES.minNames && weights[weights.length - 1]! < RULES.minWeight) {
    picked.pop();
    weights = capWeights(
      picked.map((p) => p.c.score),
      def.cap,
    );
  }

  const total = ranked.reduce((a, c) => a + c.score, 0);
  const share = (cs: Candidate[]) => (def.kind === "buys" || total <= 0 ? null : cs.reduce((a, c) => a + c.score, 0) / total);
  return {
    holdings: picked.map(({ c, t }, i) => ({
      ticker: t.ticker,
      name: t.name,
      issuer: t.issuer,
      symbol: t.symbol,
      mint: t.mint,
      coinId: t.coinId,
      icon: t.icon,
      weight: weights[i]!,
      sourceWeight: def.kind === "buys" ? Math.round(c.score) : c.score,
      cost1k: t.cost1k,
    })),
    coverage: share(ranked.filter((c) => market.get(c.key)?.length)),
    copied: share(picked.map((p) => p.c)),
    unchecked,
  };
}

/** Fewest stocks a basket may list with. */
export const minHoldings = (def: FundDef) => Math.max(RULES.minNames, Math.ceil(def.maxNames * RULES.minFill));

/** Why a basket shouldn't be listed, or null when it passes every rule. */
export function listingProblem(def: FundDef, b: BuiltBasket, asOf: string, now: Date): string | null {
  if (isStale(asOf, now)) return `The source hasn't published new data since ${asOf}`;
  if (def.kind === "copy" && (b.coverage ?? 0) < RULES.minCoverage)
    return `Only ${Math.floor((b.coverage ?? 0) * 100)}% of ${def.source} trades on Solana (needs ${Math.round(RULES.minCoverage * 100)}%)`;
  const need = minHoldings(def);
  if (b.holdings.length >= need) return null;
  if (b.unchecked > 0) return `Still checking which of its stocks can be bought (${b.holdings.length} of ${need} so far)`;
  return `Only ${b.holdings.length} of its stocks can be bought cheaply on Solana (needs ${need})`;
}

/* ── what changed ── */

/** What a fund did between two snapshots: new positions, exits, and share changes over 5%. */
export function diffSnapshots(prev: Snapshot, next: Snapshot): FundMove[] {
  const before = new Map(prev.holdings.map((h) => [tickerKey(h.ticker), h]));
  const moves: FundMove[] = [];
  const base = { fund: next.fund, date: next.asOf };

  for (const h of next.holdings) {
    const key = tickerKey(h.ticker);
    const p = before.get(key);
    before.delete(key);
    if (!p) {
      moves.push({ ...base, ticker: h.ticker, name: h.name, kind: "new", shares: h.shares, percent: h.weight });
      continue;
    }
    if (h.shares === null || p.shares === null || p.shares === 0) continue;
    const change = (h.shares - p.shares) / p.shares;
    if (Math.abs(change) < 0.05) continue;
    moves.push({
      ...base,
      ticker: h.ticker,
      name: h.name,
      kind: change > 0 ? "add" : "trim",
      shares: h.shares - p.shares,
      percent: Math.abs(change) * h.weight,
    });
  }
  for (const p of before.values()) {
    moves.push({ ...base, ticker: p.ticker, name: p.name, kind: "exit", shares: p.shares === null ? null : -p.shares, percent: p.weight });
  }

  return moves.sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0)).slice(0, 30);
}

/** ARK's trades as moves, newest and biggest first. */
export function tradesToMoves(trades: Trade[], limit = 30): FundMove[] {
  return [...trades]
    .sort((a, b) => b.date.localeCompare(a.date) || b.etfPercent - a.etfPercent)
    .slice(0, limit)
    .map((t) => ({
      fund: t.fund,
      date: t.date,
      ticker: t.ticker,
      name: t.name,
      kind: t.direction === "buy" ? "add" : "trim",
      shares: t.direction === "buy" ? t.shares : -t.shares,
      percent: t.etfPercent,
    }));
}

/** How the basket changed: names in and out, and weight moves of a percentage point or more. */
export function rebalance(prev: BasketHolding[], next: BasketHolding[]): RebalanceMove[] {
  const before = new Map(prev.map((h) => [h.mint, h]));
  const moves: RebalanceMove[] = [];
  for (const h of next) {
    const p = before.get(h.mint);
    before.delete(h.mint);
    if (!p) moves.push({ ticker: h.ticker, symbol: h.symbol, kind: "in", from: null, to: h.weight });
    else if (Math.abs(h.weight - p.weight) >= 0.01) moves.push({ ticker: h.ticker, symbol: h.symbol, kind: h.weight > p.weight ? "up" : "down", from: p.weight, to: h.weight });
  }
  for (const p of before.values()) moves.push({ ticker: p.ticker, symbol: p.symbol, kind: "out", from: p.weight, to: null });
  return moves.sort((a, b) => Math.abs((b.to ?? 0) - (b.from ?? 0)) - Math.abs((a.to ?? 0) - (a.from ?? 0)));
}

/** Shared weight between two baskets (0–1): the sum of each stock's smaller weight. */
export function overlap(a: BasketHolding[], b: BasketHolding[]): number {
  const wb = new Map(b.map((h) => [h.mint, h.weight]));
  return a.reduce((s, h) => s + Math.min(h.weight, wb.get(h.mint) ?? 0), 0);
}
