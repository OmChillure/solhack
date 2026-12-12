import { describe, expect, test } from "bun:test";
import { fundBaskets } from "../src/db/schema";
import { applyLegs, planBuy, planRebalance, planSell, TRADE } from "../src/services/funds/trade";
import { makeApp } from "./helpers";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const A = "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp";
const B = "eGGxZwNSfuNKRqQLKaz2hc4QkA2mau7skyxPdj7ondo";
const C = "Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg";
const WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
const DID = "did:privy:alice";
const TOKEN = `valid:${DID}`;

const holdings = [
  { mint: A, ticker: "AAPL", weight: 0.6 },
  { mint: B, ticker: "MSFT", weight: 0.39 },
  { mint: C, ticker: "TINY", weight: 0.01 },
];

describe("planning", () => {
  test("planBuy splits by weight and spends every unit", () => {
    const legs = planBuy(holdings, 1_000_000_000n); // $1,000
    expect(legs.map((l) => [l.ticker, l.amount])).toEqual([
      ["AAPL", 600_000_000n],
      ["MSFT", 390_000_000n],
      ["TINY", 10_000_000n],
    ]);
  });

  test("planBuy drops holdings under $1 and spreads their weight", () => {
    const legs = planBuy(holdings, 50_000_000n); // $50: TINY would get $0.50
    expect(legs.map((l) => l.ticker)).toEqual(["AAPL", "MSFT"]);
    expect(legs.reduce((s, l) => s + l.amount, 0n)).toBe(50_000_000n);
    expect(legs.every((l) => l.amount >= TRADE.minLegRaw)).toBe(true);
  });

  test("planBuy refuses an amount too small for even one stock", () => {
    expect(() => planBuy(holdings, 500_000n)).toThrow(/too small/);
  });

  test("planSell sells a share of each token, or all of it", () => {
    const units = { [A]: "1000", [B]: "333" };
    const tickers = new Map([[A, "AAPL"], [B, "MSFT"]]);
    expect(planSell(units, tickers, 0.5).map((l) => l.amount)).toEqual([500n, 166n]);
    expect(planSell(units, tickers, 1).map((l) => l.amount)).toEqual([1000n, 333n]);
    expect(() => planSell({}, tickers, 1)).toThrow(/Nothing to sell/);
  });

  test("planRebalance sells what is over target and buys what is under", () => {
    // $1 per raw unit: AAPL $700, MSFT $300, plus $50 of a token the fund dropped.
    const units = { [A]: "700", [B]: "300", [C]: "50" };
    const prices = new Map([A, B, C].map((m) => [m, { usdPerRaw: 1 }]));
    const plan = planRebalance(units, prices, [
      { mint: A, ticker: "AAPL", weight: 0.5 },
      { mint: B, ticker: "MSFT", weight: 0.5 },
    ]);
    expect(plan.valueUsd).toBe(1050);
    expect(plan.sells.map((s) => [s.mint, s.amount])).toEqual([
      [A, 175n], // 700 → 525
      [C, 50n], // no longer in the fund: all of it
    ]);
    expect(plan.buys).toEqual([{ mint: B, ticker: "MSFT", usd: 225 }]);
  });

  test("applyLegs adds what buys received and removes what sells sent", () => {
    const leg = { inputMint: USDC, outputMint: A, inUsd: 1, outUsd: 1, depositUsd: 0, requestId: "r" };
    const out = applyLegs({ [A]: "100", [B]: "40" }, [
      { ...leg, mint: A, ticker: "AAPL", side: "buy", inAmount: "2000000", outAmount: "25", status: "done" },
      { ...leg, mint: B, ticker: "MSFT", side: "sell", inAmount: "40", outAmount: "3000000", status: "done" },
      { ...leg, mint: C, ticker: "TINY", side: "buy", inAmount: "1000000", outAmount: "9", status: "failed" },
    ]);
    expect(out).toEqual({ units: { [A]: "125" }, usdcIn: 2, usdcOut: 3 });
  });
});

describe("fund trade routes", () => {
  const order = (url: URL, opts: { outUsd?: number } = {}) => {
    const inputMint = url.searchParams.get("inputMint")!;
    const outputMint = url.searchParams.get("outputMint")!;
    const amount = url.searchParams.get("amount")!;
    const usd = Number(amount) / 1e6;
    return Response.json({
      inputMint,
      outputMint,
      inAmount: amount,
      outAmount: String(Number(amount) * 2),
      otherAmountThreshold: amount,
      feeBps: 10,
      transaction: `tx-${outputMint.slice(0, 4)}`,
      requestId: `req-${outputMint.slice(0, 4)}`,
      router: "jupiterz",
      inUsdValue: usd,
      outUsdValue: opts.outUsd ?? usd * 0.999,
      rentFeeLamports: 0,
    });
  };

  async function setup(orderRoute = (url: URL) => order(url)) {
    const ctx = await makeApp({
      profiles: { [DID]: { tapeWallet: WALLET } },
      routes: {
        "/swap/v2/order": orderRoute,
        "/swap/v2/execute": () => Response.json({ status: "Success", signature: "sig" }),
        "/tokens/v2/search": () => Response.json([{ id: A, symbol: "AAPLx", decimals: 6, usdPrice: 0.5 }]),
      },
    });
    await ctx.db.insert(fundBaskets).values({
      slug: "ark-innovation",
      asOf: "2026-12-09",
      listed: true,
      holdings: [
        { ticker: "AAPL", name: "Apple", issuer: "xstocks", symbol: "AAPLx", mint: A, coinId: null, icon: null, weight: 0.6, sourceWeight: null, cost1k: null },
        { ticker: "MSFT", name: "Microsoft", issuer: "ondo", symbol: "MSFTon", mint: B, coinId: null, icon: null, weight: 0.4, sourceWeight: null, cost1k: null },
      ],
      moves: [],
      rebalance: [],
    });
    await ctx.call("/api/auth/sync", { method: "POST", token: TOKEN });
    return ctx;
  }

  const json = (body: unknown) => ({ method: "POST", token: TOKEN, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  test("quote → execute buys every holding and records the position", async () => {
    const { call } = await setup();
    const q = await call("/api/funds/ark-innovation/quote", json({ side: "buy", amount: "100000000" }));
    expect(q.status).toBe(200);
    const quoted = await q.json();
    expect(quoted.transactions.map((t: { ticker: string }) => t.ticker)).toEqual(["AAPL", "MSFT"]);
    expect(quoted.order.summary).toMatchObject({ swaps: 2, blocked: [] });

    const signed = quoted.transactions.map((t: { requestId: string }) => ({ requestId: t.requestId, signedTransaction: "AQID" }));
    const ex = await call(`/api/funds/orders/${quoted.order.id}/execute`, json({ signed }));
    expect(ex.status).toBe(200);
    expect((await ex.json()).order.status).toBe("done");

    // The same order can't be sent twice.
    expect((await call(`/api/funds/orders/${quoted.order.id}/execute`, json({ signed }))).status).toBe(400);

    const pos = await (await call("/api/funds/ark-innovation/position", { token: TOKEN })).json();
    // AAPL: $60 bought 120,000,000 raw at $0.5 per whole token (6 decimals) → $60.
    expect(pos.holdings.find((h: { mint: string }) => h.mint === A)).toMatchObject({ ticker: "AAPL", valueUsd: 60 });
    expect(pos.netDepositUsd).toBe(100);
  });

  test("a swap that would lose too much is blocked, the rest still trade", async () => {
    const { call } = await setup((url) => (url.searchParams.get("outputMint") === B ? order(url, { outUsd: 1 }) : order(url)));
    const quoted = await (await call("/api/funds/ark-innovation/quote", json({ side: "buy", amount: "100000000" }))).json();
    expect(quoted.transactions.map((t: { ticker: string }) => t.ticker)).toEqual(["AAPL"]);
    expect(quoted.order.summary.blocked).toEqual([{ ticker: "MSFT", reason: expect.stringMatching(/worse than fair value/), loss: expect.any(Number), overridable: false }]);
  });

  test("a swap kept out only by its price goes through when the user accepts it, up to 10% worse", async () => {
    // MSFT gets $40: $38 back is 5% worse than fair value.
    const { call } = await setup((url) => (url.searchParams.get("outputMint") === B ? order(url, { outUsd: 38 }) : order(url)));
    const strict = await (await call("/api/funds/ark-innovation/quote", json({ side: "buy", amount: "100000000" }))).json();
    expect(strict.order.summary.blocked).toEqual([{ ticker: "MSFT", reason: expect.stringMatching(/5\.0% worse/), loss: expect.closeTo(0.05, 5), overridable: true }]);

    const accepted = await (await call("/api/funds/ark-innovation/quote", json({ side: "buy", amount: "100000000", acceptWorse: true }))).json();
    expect(accepted.transactions.map((t: { ticker: string }) => t.ticker)).toEqual(["AAPL", "MSFT"]);
    expect(accepted.order.summary).toMatchObject({ swaps: 2, blocked: [] });
  });

  test("accepting a worse price never lets through a swap that loses most of its value", async () => {
    const { call } = await setup((url) => (url.searchParams.get("outputMint") === B ? order(url, { outUsd: 1 }) : order(url)));
    const quoted = await (await call("/api/funds/ark-innovation/quote", json({ side: "buy", amount: "100000000", acceptWorse: true }))).json();
    expect(quoted.transactions.map((t: { ticker: string }) => t.ticker)).toEqual(["AAPL"]);
    expect(quoted.order.summary.blocked[0]).toMatchObject({ ticker: "MSFT", overridable: false });
  });

  test("auto-rebalance needs the server's signer", async () => {
    const { call } = await setup();
    expect(await (await call("/api/funds/signer", { token: TOKEN })).json()).toEqual({ signerId: null });
    expect((await call("/api/funds/ark-innovation/auto", json({ enabled: true }))).status).toBe(400);
  });
});
