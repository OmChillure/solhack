import type { Database } from "../../db/client";
import { fundsRepo, type BasketInsert, type FundsRepo } from "../../db/funds";
import type { CoinGeckoClient } from "../coingecko";
import type { JupiterClient } from "../jupiter";
import {
  FUNDS,
  RULES,
  diffSnapshots,
  fill,
  isStale,
  listingProblem,
  overlap,
  priceBook,
  rankBuys,
  rankHoldings,
  rebalance,
  sourcesOf,
  tradesToMoves,
  type Candidate,
  type FundDef,
  type FundMove,
} from "./baskets";
import { BuyChecker, coinPrices, fetchUniverse, pickToken, quoteOrder, stockReturns, type Market, type Prices } from "./market";
import { ARK_FUNDS, SOURCE_FUNDS, fetchArkTrades, fetchSnapshot, isoDate, tickerKey, type Snapshot, type Trade } from "./sources";

/**
 * The funds job, once a day after US issuers publish:
 *   1. download every source fund's holdings and ARK's trades,
 *   2. refresh the list of Solana stock tokens from the four issuers (CoinGecko),
 *   3. rank each basket's stocks, then check through Jupiter, best-ranked first, that a $1,000 USDC
 *      buy goes through at a sane cost, until the basket is full (checks are cached for days),
 *   4. build each basket, decide whether it's listed, and record what changed.
 * A source that fails keeps its last good snapshot; the run reports it and carries on. When Jupiter's
 * rate limit stops the checks, the run says so and the schedule comes back an hour later to finish.
 */

export interface IngestDeps {
  db: Database;
  coingecko: CoinGeckoClient;
  jupiter: JupiterClient;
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
  /** Jupiter's rate limit stopped the checks: some stocks are still unchecked. */
  pending: boolean;
  baskets: Record<string, string>;
  /** Stocks whose 1/3/6/12-month price history was refreshed. */
  returns: number | string;
}

const DAY = 86_400_000;
/** How long a buy check stays good: routes that work are re-priced sooner than dead ones. */
const CHECK_MAX_AGE_MS = { routable: 3 * DAY, dead: 7 * DAY };
/** Price history is refreshed once a day (a little less, so the evening run always does it). */
const RETURNS_MAX_AGE_MS = 20 * 3_600_000;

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
          const snap = await fetchSnapshot(src, f, now);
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
      const universe = await fetchUniverse(deps.coingecko);
      await repo.syncTokens(universe.tokens);
      prices = universe.prices;
      report.tokens = universe.tokens.length;
    } catch (err) {
      report.tokens = `failed: ${message(err)} (using the last list)`;
    }
    const market: Market = await repo.tokens();
    if (prices.size === 0) prices = await coinPrices(deps.coingecko, [...market.values()].flat().map((t) => t.coinId)).catch(() => new Map());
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
          await repo.saveCost(t.mint, null);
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
    const ranked = new Map(FUNDS.map((def) => [def.slug, rank(def, ctx)] as const));
    const checked = new Set<string>();

    const check = async (key: string) => {
      const tokens = market.get(key);
      if (!tokens || checked.has(key)) return;
      checked.add(key);
      for (const t of quoteOrder(tokens)) {
        if ("token" in pickToken(tokens, RULES.maxCostPct)) return; // one buyable token is enough
        const maxAge = t.routable ? CHECK_MAX_AGE_MS.routable : CHECK_MAX_AGE_MS.dead;
        if (t.checkedAt && now.getTime() - t.checkedAt.getTime() < maxAge) continue;
        if (checker.exhausted || t.decimals === null) continue;
        try {
          const cost = await checker.cost({ mint: t.mint, decimals: t.decimals }, prices.get(t.coinId)?.usd ?? null);
          await repo.saveCost(t.mint, cost);
          Object.assign(t, { cost1k: cost, routable: cost !== null, checkedAt: now });
          report.quoted++;
        } catch (err) {
          log(`buy check ${t.symbol} (${t.issuer}) failed: ${message(err)}`);
        }
      }
    };
    /* 4 ── baskets, each saved as soon as its stocks are checked (a first run shows funds early) */
    const listed: { name: string; holdings: BasketInsert["holdings"] }[] = [];
    const held = new Set<string>();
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
        for (const h of built.holdings) held.add(tickerKey(h.ticker));
        report.baskets[def.slug] = `${row.listed ? "listed" : `hidden (${row.reason})`} · ${built.holdings.length} stocks`;
      } catch (err) {
        report.baskets[def.slug] = `failed: ${message(err)}`;
      }
      log(`${def.slug}: ${report.baskets[def.slug]}`);
    }
    report.pending ||= checker.exhausted;

    /* 5 ── 1, 3, 6 and 12-month returns of every stock a basket holds (one CoinGecko chart each) */
    try {
      const known = await repo.returns();
      for (const key of held) {
        const updated = known.get(key)?.updatedAt;
        if (updated && now.getTime() - updated.getTime() < RETURNS_MAX_AGE_MS) continue;
        const r = await stockReturns(deps.coingecko, market.get(key) ?? []);
        if (!r) continue;
        await repo.saveReturns({ key, ...r, updatedAt: now });
        (report.returns as number)++;
      }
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

/** What the rankings read: the latest holdings, ARK's recent trades and DYNF a week apart. */
interface Ctx {
  snaps: Map<string, Snapshot>;
  arkTrades: Trade[];
  dynfNow: Snapshot | null;
  dynfBefore: Snapshot | null;
  now: Date;
}

async function context(repo: FundsRepo, now: Date): Promise<Ctx> {
  const snaps = await repo.latestSnapshots();
  const lastTrade = await repo.lastTradeDate();
  const arkTrades = lastTrade ? await repo.tradesSince(ARK_FUNDS, isoDate(new Date(Date.parse(lastTrade) - 6 * DAY))) : [];
  const dynfNow = snaps.get("DYNF") ?? null;
  // DYNF's earlier side: about a week back, or whatever older snapshot exists while history builds.
  const dynfBefore = dynfNow
    ? ((await repo.snapshotBefore("DYNF", dynfNow.asOf, isoDate(new Date(Date.parse(dynfNow.asOf) - 5 * DAY)))) ??
      (await repo.snapshotBefore("DYNF", dynfNow.asOf)))
    : null;
  return { snaps, arkTrades, dynfNow, dynfBefore, now };
}

function rank(def: FundDef, ctx: Ctx): { ranked: Candidate[]; asOf: string | null } {
  if (def.kind !== "buys") return rankHoldings(def, ctx.snaps, ctx.now);
  const ranked = rankBuys(ctx.arkTrades, ctx.dynfNow, ctx.dynfBefore, priceBook(ctx.snaps.values()));
  const dates = [...ctx.arkTrades.map((t) => t.date), ...(ctx.dynfBefore && ctx.dynfNow ? [ctx.dynfNow.asOf] : [])];
  return { ranked, asOf: ranked.length ? dates.reduce((a, b) => (b > a ? b : a)) : null };
}

/** What the basket's source funds did lately, limited to stocks that have a Solana token. */
async function movesFor(def: FundDef, ctx: Ctx, repo: FundsRepo, market: Market): Promise<FundMove[]> {
  const moves: FundMove[] = [];
  const funds = sourcesOf(def).filter((f) => ctx.snaps.get(f) && !isStale(ctx.snaps.get(f)!.asOf, ctx.now));
  const ark = funds.filter((f) => ARK_FUNDS.includes(f));
  const trades = ctx.arkTrades.filter((t) => ark.includes(t.fund) && (def.kind !== "buys" || t.direction === "buy"));
  moves.push(...tradesToMoves(trades, 200));
  for (const fund of funds.filter((f) => !ARK_FUNDS.includes(f))) {
    const snap = ctx.snaps.get(fund)!;
    const prev = fund === "DYNF" ? ctx.dynfBefore : await repo.snapshotBefore(fund, snap.asOf);
    if (prev) moves.push(...diffSnapshots(prev, snap).filter((m) => def.kind !== "buys" || m.kind === "new" || m.kind === "add"));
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

const nyParts = (d: Date) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
};

export interface LastRun {
  startedAt: Date;
  finishedAt: Date | null;
  ok: boolean | null;
  report?: unknown;
}

/** Should a run start now, given the last one? */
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
