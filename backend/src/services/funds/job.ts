import type { Database } from "../../db/client";
import { HttpError } from "../../lib/errors";
import { fundsRepo, type BasketInsert, type FundsRepo } from "../../db/funds";
import type { CoinGeckoClient } from "../coingecko";
import type { JupiterClient } from "../jupiter";
import type { TiingoClient } from "../tiingo";
import {
  FUNDS,
  RULES,
  diffSnapshots,
  fill,
  isStale,
  listingProblem,
  overlap,
  rankHoldings,
  rebalance,
  tradesToMoves,
  type FundDef,
  type FundMove,
} from "./baskets";
import { BuyChecker, fetchUniverse, livePrices, pickToken, priceKey, quoteOrder, realReturns, stockReturns, type Market, type PeriodReturns, type Prices, type StockToken } from "./market";
import { ARK_FUNDS, SOURCE_FUNDS, fetchArkTrades, fetchSnapshot, isoDate, tickerKey, type Snapshot, type Trade } from "./sources";

/**
 * The funds job, once a day after US issuers publish:
 *   1. download every source fund's holdings and ARK's trades,
 *   2. refresh the list of Solana stock tokens from the four issuers (CoinGecko and Jupiter),
 *   3. rank each basket's stocks, then check through Jupiter, best-ranked first, that a $1,000 USDC
 *      buy goes through at a sane cost, until the basket is full (fresh quotes every day),
 *   4. build each basket, decide whether it's listed, and record what changed,
 *   5. work out each held stock's 1, 3, 6 and 12-month returns (Tiingo's closing prices, else its tokens').
 * A source that fails keeps its last good snapshot; the run reports it and carries on. When Jupiter's
 * rate limit stops the checks, the run says so and the schedule comes back an hour later to finish.
 */

export interface IngestDeps {
  db: Database;
  coingecko: CoinGeckoClient;
  jupiter: JupiterClient;
  /** Real closing prices for returns; without it, returns come from the tokens' history. */
  tiingo?: TiingoClient;
  fetch?: typeof fetch;
  now?: () => Date;
  log?: (msg: string) => void;
  /** Pacing for Jupiter checks (tests set these to 0). */
  checkGapMs?: number;
  checkBackoffMs?: number;
}

export interface IngestReport {
  snapshots: Record<string, string>;
  trades: number | string;
  tokens: number | string;
  quoted: number;
  /** Jupiter's or Tiingo's limit stopped the run short: the rest waits for a retry an hour later. */
  pending: boolean;
  baskets: Record<string, string>;
  /** Stocks whose 1/3/6/12-month price history was refreshed. */
  returns: number | string;
}

const DAY = 86_400_000;
/**
 * A rebalance re-quotes every token it considers: a check counts only from the same day (the hourly
 * retries reuse it). An older one stands in only when Jupiter's rate limit stops the re-quoting.
 */
const CHECK_MAX_AGE_MS = 20 * 3_600_000;
/** Price history is refreshed once a day (a little less, so the evening run always does it). */
const RETURNS_MAX_AGE_MS = 20 * 3_600_000;
/** Tiingo's free plan allows about 50 requests an hour; a run uses fewer and the hourly retry does the rest. */
const TIINGO_PER_RUN = 45;

export async function runFundsIngest(deps: IngestDeps): Promise<IngestReport> {
  const repo = fundsRepo(deps.db);
  const f = deps.fetch ?? fetch;
  const now = deps.now?.() ?? new Date();
  const log = deps.log ?? (() => {});
  const report: IngestReport = { snapshots: {}, trades: 0, tokens: 0, quoted: 0, pending: false, baskets: {}, returns: 0 };
  const runId = await repo.startRun();

  try {
    /* 1 ── holdings and trades */
    await Promise.all(
      Object.values(SOURCE_FUNDS).map(async (src) => {
        try {
          const snap = await fetchSnapshot(src, f);
          await repo.saveSnapshot(snap);
          report.snapshots[src.fund] = `${snap.asOf} (${snap.holdings.length} stocks)`;
        } catch (err) {
          report.snapshots[src.fund] = `failed: ${message(err)}`;
        }
      }),
    );
    try {
      const trades = await fetchArkTrades(ARK_FUNDS, isoDate(new Date(now.getTime() - 14 * DAY)), f);
      await repo.saveTrades(trades);
      report.trades = trades.length;
    } catch (err) {
      report.trades = `failed: ${message(err)}`;
    }
    log(`holdings: ${Object.entries(report.snapshots).map(([k, v]) => `${k} ${v}`).join(" · ")} · ARK trades: ${report.trades}`);

    /* 2 ── the tokens that exist */
    let prices: Prices = new Map();
    try {
      const universe = await fetchUniverse(deps.coingecko, deps.jupiter);
      await repo.syncTokens(universe.tokens);
      prices = universe.prices;
      report.tokens = universe.tokens.length;
    } catch (err) {
      report.tokens = `failed: ${message(err)} (using the last list)`;
    }
    const market: Market = await repo.tokens();
    if (prices.size === 0) prices = await livePrices(deps.coingecko, deps.jupiter, [...market.values()].flat()).catch(() => new Map());
    // Decimals, once per token (Jupiter's token list, 100 a request). A token Jupiter doesn't know
    // can't be bought through it.
    const checker = new BuyChecker(deps.jupiter, { gapMs: deps.checkGapMs, backoffMs: deps.checkBackoffMs });
    const noDecimals = [...market.values()].flat().filter((t) => t.decimals === null && t.routable !== false);
    if (noDecimals.length) {
      try {
        const facts = await checker.tokens(noDecimals.map((t) => t.mint));
        for (const t of noDecimals) t.decimals = facts.get(t.mint)?.decimals ?? null;
        await repo.saveDecimals(noDecimals.filter((t) => t.decimals !== null).map((t) => ({ mint: t.mint, decimals: t.decimals! })));
        for (const t of noDecimals.filter((t) => t.decimals === null)) {
          await repo.saveCost(t.mint, null, now);
          Object.assign(t, { cost1k: null, routable: false, checkedAt: now });
        }
      } catch (err) {
        report.pending = true; // nothing can be checked without decimals; try again in an hour
        log(`token decimals failed: ${message(err)}`);
      }
    }
    log(`tokens: ${report.tokens}`);

    /* 3 ── rank; buys are checked best-first, fund by fund, below */
    const ctx = await context(repo, now);
    const ranked = new Map(FUNDS.map((def) => [def.slug, rankHoldings(def, ctx.snaps, now)] as const));
    const checked = new Set<string>();

    const today = (t: StockToken) => !!t.checkedAt && now.getTime() - t.checkedAt.getTime() < CHECK_MAX_AGE_MS;
    const check = async (key: string) => {
      const tokens = market.get(key);
      if (!tokens || checked.has(key)) return;
      checked.add(key);
      for (const t of quoteOrder(tokens)) {
        if ("token" in pickToken(tokens.filter(today), RULES.maxCostPct)) return; // one token bought fine today is enough
        if (today(t) || checker.exhausted || t.decimals === null) continue;
        try {
          const cost = await checker.cost({ mint: t.mint, decimals: t.decimals }, prices.get(priceKey(t))?.usd ?? null);
          await repo.saveCost(t.mint, cost, now);
          Object.assign(t, { cost1k: cost, routable: cost !== null, checkedAt: now });
          report.quoted++;
        } catch (err) {
          log(`buy check ${t.symbol} (${t.issuer}) failed: ${message(err)}`);
        }
      }
    };
    /* 4 ── baskets, each saved as soon as its stocks are checked (a first run shows funds early) */
    const listed: { name: string; holdings: BasketInsert["holdings"] }[] = [];
    const held = new Map<string, string>(); // ticker key → ticker
    for (const def of FUNDS) {
      let ok = 0;
      for (const c of ranked.get(def.slug)?.ranked ?? []) {
        if (ok >= def.maxNames) break;
        await check(c.key);
        if ("token" in pickToken(market.get(c.key), RULES.maxCostPct)) ok++;
      }
      try {
        const r = ranked.get(def.slug)!;
        if (!r.asOf) {
          report.baskets[def.slug] = "skipped: no source data yet";
          continue;
        }
        const built = fill(def, r.ranked, market);
        const reason = listingProblem(def, built, r.asOf, now);
        const row: BasketInsert = {
          slug: def.slug,
          asOf: r.asOf,
          listed: reason === null,
          reason,
          sourceAsOf: r.asOf,
          holdings: built.holdings,
          coverage: built.coverage,
          copied: built.copied,
          moves: await movesFor(def, ctx, repo, market),
          rebalance: [],
        };
        // The benchmark is meant to overlap: it's what everything else is compared with.
        if (row.listed && def.category !== "baseline") {
          const twin = listed.find((l) => overlap(row.holdings!, l.holdings!) > RULES.maxOverlap);
          if (twin) {
            row.listed = false;
            row.reason = `Holds mostly the same stocks as ${twin.name}`;
          } else listed.push({ name: def.name, holdings: row.holdings });
        }
        const prev = await repo.basketBefore(def.slug, row.asOf);
        row.rebalance = prev ? rebalance(prev.holdings, row.holdings!) : [];
        await repo.saveBasket(row);
        for (const h of built.holdings) held.set(tickerKey(h.ticker), h.ticker);
        report.baskets[def.slug] = `${row.listed ? "listed" : `hidden (${row.reason})`} · ${built.holdings.length} stocks`;
      } catch (err) {
        report.baskets[def.slug] = `failed: ${message(err)}`;
      }
      log(`${def.slug}: ${report.baskets[def.slug]}`);
    }
    report.pending ||= checker.exhausted;

    /* 5 ── 1, 3, 6 and 12-month returns of every stock a basket holds, stalest first */
    try {
      const known = await repo.returns();
      const age = (key: string) => known.get(key)?.updatedAt.getTime() ?? 0;
      const due = [...held].filter(([key]) => now.getTime() - age(key) >= RETURNS_MAX_AGE_MS).sort(([a], [b]) => age(a) - age(b));
      let tiingo = deps.tiingo;
      let tiingoLeft = TIINGO_PER_RUN;
      for (const [key, ticker] of due) {
        let r: PeriodReturns | null = null;
        // Tiingo's turn for this stock comes in a later run (its allowance is used up).
        let later = false;
        if (tiingo && tiingoLeft > 0) {
          tiingoLeft--;
          try {
            r = await realReturns(tiingo, ticker, now);
          } catch (err) {
            if (err instanceof HttpError && err.status === 429) {
              tiingoLeft = 0;
              later = true;
            } else if (err instanceof HttpError && err.status === 401) {
              log("Tiingo rejected the API key: returns come from the tokens this run");
              tiingo = undefined;
            } else log(`Tiingo ${ticker} failed: ${message(err)}`);
          }
        } else if (tiingo) later = true;
        if (later) {
          report.pending = true;
          if (known.has(key)) continue; // keep the last figures until Tiingo answers
        }
        r ??= await stockReturns(deps.coingecko, market.get(key) ?? []);
        if (!r) continue;
        // A stand-in from the tokens is dated long ago, so the next run asks Tiingo first.
        await repo.saveReturns({ key, ...r, updatedAt: later ? new Date(0) : now });
        (report.returns as number)++;
      }
      // Stocks no fund holds any more drop out, once every basket was built (a failed one may still hold them).
      if (FUNDS.every((d) => /^(listed|hidden)/.test(report.baskets[d.slug] ?? ""))) await repo.pruneReturns([...held.keys()]);
    } catch (err) {
      report.returns = `failed after ${report.returns}: ${message(err)}`;
    }
    log(`returns: ${report.returns} stocks refreshed`);
    log(`Jupiter: ${report.quoted} quotes for ${checked.size} stocks${checker.exhausted ? ", stopped at the rate limit (the rest go next run)" : ""}`);

    await repo.finishRun(runId, true, { ...report });
    return report;
  } catch (err) {
    await repo.finishRun(runId, false, { ...report, error: message(err) }).catch(() => {});
    throw err;
  }
}

/** What the baskets read: the latest holdings and ARK's recent trades. */
interface Ctx {
  snaps: Map<string, Snapshot>;
  arkTrades: Trade[];
  now: Date;
}

async function context(repo: FundsRepo, now: Date): Promise<Ctx> {
  const snaps = await repo.latestSnapshots();
  const lastTrade = await repo.lastTradeDate();
  const arkTrades = lastTrade ? await repo.tradesSince(ARK_FUNDS, isoDate(new Date(Date.parse(lastTrade) - 6 * DAY))) : [];
  return { snaps, arkTrades, now };
}

/**
 * What the real fund did lately, limited to stocks that have a Solana token: ARK's daily trades, or
 * for the others, the change since their previous holdings file.
 */
async function movesFor(def: FundDef, ctx: Ctx, repo: FundsRepo, market: Market): Promise<FundMove[]> {
  const snap = ctx.snaps.get(def.source);
  if (!snap || isStale(snap.asOf, ctx.now)) return [];
  const moves: FundMove[] = [];
  if (ARK_FUNDS.includes(def.source)) moves.push(...tradesToMoves(ctx.arkTrades.filter((t) => t.fund === def.source), 200));
  else {
    const prev = await repo.snapshotBefore(def.source, snap.asOf);
    if (prev) moves.push(...diffSnapshots(prev, snap));
  }
  return moves
    .filter((m) => market.has(tickerKey(m.ticker)))
    .map((m) => ({ ...m, name: market.get(tickerKey(m.ticker))![0]!.name })) // CoinGecko's name, not the issuer's all-caps one
    .sort((a, b) => b.date.localeCompare(a.date) || (b.percent ?? 0) - (a.percent ?? 0))
    .slice(0, 30);
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/* ── schedule ────────────────────────────────────────────── */

/**
 * Runs the job once a day after US issuers publish (about 8:15 PM New York time), right away when
 * there has never been a run, and again an hour later after a failed run or one that Jupiter's rate
 * limit cut short. Single process: a flag keeps two runs from overlapping.
 */
const RUN_AT_MINUTES = 20 * 60 + 15;
const CHECK_EVERY_MS = 10 * 60_000;
const RETRY_AFTER_MS = 60 * 60_000;
/** A run that never finished (the process died) counts as failed after this long. */
const STUCK_AFTER_MS = 2 * 60 * 60_000;

/** New York date, weekday and minutes after midnight. */
export const nyParts = (d: Date) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hourCycle: "h23",
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    weekend: parts.weekday === "Sat" || parts.weekday === "Sun",
  };
};

export interface LastRun {
  startedAt: Date;
  finishedAt: Date | null;
  ok: boolean | null;
  report?: unknown;
}

export function isDue(now: Date, last: LastRun | null): boolean {
  if (!last) return true;
  const age = now.getTime() - last.startedAt.getTime();
  const failed = last.ok === false || (last.finishedAt === null && age > STUCK_AFTER_MS);
  if (last.finishedAt === null && !failed) return false; // still running elsewhere
  const pending = !failed && (last.report as { pending?: boolean } | null | undefined)?.pending === true;
  if (failed || pending) return age > RETRY_AFTER_MS;

  const n = nyParts(now);
  const l = nyParts(last.startedAt);
  const ranAfterPublishToday = l.date === n.date && l.minutes >= RUN_AT_MINUTES;
  return n.minutes >= RUN_AT_MINUTES && !ranAfterPublishToday;
}

export function startFundsSchedule(deps: IngestDeps) {
  const log = deps.log ?? ((m: string) => console.log(`[funds] ${m}`));
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const last = await fundsRepo(deps.db).lastRun();
      if (!isDue(deps.now?.() ?? new Date(), last)) return;
      log("starting a run");
      const started = Date.now();
      await runFundsIngest({ ...deps, log });
      log(`done in ${Math.round((Date.now() - started) / 1000)}s`);
    } catch (err) {
      log(`run failed: ${message(err)}`);
    } finally {
      running = false;
    }
  };

  const first = setTimeout(tick, 5_000);
  const timer = setInterval(tick, CHECK_EVERY_MS);
  first.unref?.();
  timer.unref?.();

  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
