import type { Database } from "../../db/client";
import { fundsRepo } from "../../db/funds";
import { positionsRepo } from "../../db/positions";
import type { FundLeg } from "../../db/schema";
import type { JupiterClient } from "../jupiter";
import type { WalletSigner } from "../signer";
import { nyParts } from "./job";
import { applyLegs, executeLegs, orderStatus, planRebalance, pricesFor, quoteLegs, TRADE, type LegSpec } from "./trade";

/**
 * The weekday rebalance: every position whose owner turned auto-rebalance on is brought back to its
 * fund's latest weights, signed by Tape's signer on the user's wallet. Sells go first; buys only
 * spend what the sells brought in, never the user's other USDC. Runs after the US open, when market
 * makers quote stock tokens at their tightest.
 */

export interface RebalanceDeps {
  db: Database;
  jupiter: JupiterClient;
  signer: WalletSigner;
  log?: (m: string) => void;
  now?: () => Date;
}

/** 10:15 AM New York: past the opening auction, when spreads have settled. */
const RUN_AT_MINUTES = 10 * 60 + 15;
/** Past 3:30 PM the run waits for the next trading day. */
const STOP_AT_MINUTES = 15 * 60 + 30;
const CHECK_EVERY_MS = 5 * 60_000;

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Signs the legs with Tape's signer and sends them. */
async function signAndSend(deps: RebalanceDeps, walletId: string, legs: FundLeg[], transactions: Map<string, string>) {
  const signed = new Map<string, string>();
  for (const l of legs) {
    const tx = l.requestId ? transactions.get(l.requestId) : undefined;
    if (l.status !== "quoted" || !tx) continue;
    try {
      signed.set(l.requestId!, await deps.signer.signTransaction(walletId, tx));
    } catch (err) {
      l.status = "failed";
      l.reason = `Signing failed: ${message(err)}`;
    }
  }
  return executeLegs(deps.jupiter, legs, signed);
}

export interface RebalanceReport {
  positions: number;
  rebalanced: number;
  skipped: number;
  failed: number;
}

export async function runRebalance(deps: RebalanceDeps): Promise<RebalanceReport> {
  const log = deps.log ?? (() => {});
  const positions = positionsRepo(deps.db);
  const funds = fundsRepo(deps.db);
  const today = nyParts(deps.now?.() ?? new Date()).date;
  const report: RebalanceReport = { positions: 0, rebalanced: 0, skipped: 0, failed: 0 };

  for (const p of await positions.autoRebalancing()) {
    report.positions++;
    const who = `${p.slug} for ${p.userId.slice(0, 8)}`;
    try {
      if (!p.wallet || !p.privyWalletId || !Object.keys(p.units).length) {
        report.skipped++;
        continue;
      }
      if (p.rebalancedAt && nyParts(p.rebalancedAt).date === today) {
        report.skipped++;
        continue;
      }
      const basket = await funds.latestBasket(p.slug);
      if (!basket?.listed) {
        report.skipped++;
        continue;
      }
      // The user can take Tape's signer off their wallet at any time; then rebalancing stops.
      if ((await deps.signer.walletIdFor(p.wallet)) !== p.privyWalletId) {
        await positions.setAutoRebalance(p.userId, p.slug, false, null);
        log(`${who}: signer removed, auto-rebalance off`);
        report.skipped++;
        continue;
      }

      const mints = [...new Set([...Object.keys(p.units), ...basket.holdings.map((h) => h.mint)])];
      const plan = planRebalance(p.units, await pricesFor(deps.jupiter, mints), basket.holdings);
      if (!plan.sells.length && !plan.buys.length) {
        await positions.applyTrade(p.userId, p.slug, p.units, 0, true);
        report.skipped++;
        continue;
      }

      const sellQuote = plan.sells.length ? await quoteLegs(deps.jupiter, p.wallet, plan.sells) : { legs: [], transactions: new Map() };
      const sold = await signAndSend(deps, p.privyWalletId, sellQuote.legs, sellQuote.transactions);

      // Buys share out exactly what the sells brought in.
      const proceeds = sold.filter((l) => l.status === "done").reduce((s, l) => s + BigInt(l.outAmount), 0n);
      const wanted = plan.buys.reduce((s, b) => s + b.usd, 0);
      const scale = wanted > 0 ? Math.min(1, Number(proceeds) / 1e6 / wanted) : 0;
      const buySpecs: LegSpec[] = plan.buys
        .map((b) => ({ mint: b.mint, ticker: b.ticker, side: "buy" as const, amount: BigInt(Math.floor(b.usd * scale * 1e6)) }))
        .filter((b) => b.amount >= TRADE.minLegRaw);
      const buyQuote = buySpecs.length ? await quoteLegs(deps.jupiter, p.wallet, buySpecs) : { legs: [], transactions: new Map() };
      const bought = await signAndSend(deps, p.privyWalletId, buyQuote.legs, buyQuote.transactions);

      const legs = [...sold, ...bought];
      const order = await positions.createOrder({ userId: p.userId, slug: p.slug, kind: "rebalance", wallet: p.wallet, legs });
      await positions.finishOrder(order.id, legs, orderStatus(legs));
      const { units } = applyLegs(p.units, legs);
      await positions.applyTrade(p.userId, p.slug, units, 0, true);

      const done = legs.filter((l) => l.status === "done").length;
      log(`${who}: ${done}/${legs.length} swaps done (value $${plan.valueUsd.toFixed(2)})`);
      report.rebalanced++;
    } catch (err) {
      report.failed++;
      log(`${who}: failed: ${message(err)}`);
    }
  }
  return report;
}

/** Weekdays between 10:15 AM and 3:30 PM New York, once a day. Market holidays just find no quotes. */
export function isRebalanceTime(now: Date, lastRunDate: string | null) {
  const n = nyParts(now);
  return !n.weekend && n.minutes >= RUN_AT_MINUTES && n.minutes < STOP_AT_MINUTES && lastRunDate !== n.date;
}

export function startRebalanceSchedule(deps: RebalanceDeps) {
  const log = deps.log ?? ((m: string) => console.log(`[rebalance] ${m}`));
  let running = false;
  let lastRunDate: string | null = null;

  const tick = async () => {
    const now = deps.now?.() ?? new Date();
    if (running || !isRebalanceTime(now, lastRunDate)) return;
    running = true;
    lastRunDate = nyParts(now).date;
    try {
      const r = await runRebalance({ ...deps, log });
      log(`done: ${r.rebalanced} rebalanced, ${r.skipped} skipped, ${r.failed} failed of ${r.positions}`);
    } catch (err) {
      log(`run failed: ${message(err)}`);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, CHECK_EVERY_MS);
  timer.unref?.();
  void tick();
  return () => clearInterval(timer);
}
