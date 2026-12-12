import { Hono } from "hono";
import { z } from "zod";
import { fundsRepo } from "../db/funds";
import { positionsRepo } from "../db/positions";
import type { FundLeg, FundOrder } from "../db/schema";
import { usersRepo } from "../db/users";
import { HttpError, notFound } from "../lib/errors";
import { baseUnits } from "../lib/schemas";
import { validate } from "../lib/validate";
import { fundBySlug } from "../services/funds/baskets";
import { applyLegs, executeLegs, orderStatus, planBuy, planSell, pricesFor, quoteLegs, TRADE } from "../services/funds/trade";
import type { AppDeps, AppEnv } from "../types";

const slugParam = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,60}$/) });

const publicLeg = (l: FundLeg) => ({
  ticker: l.ticker,
  mint: l.mint,
  side: l.side,
  inUsd: l.inUsd,
  outUsd: l.outUsd,
  depositUsd: l.depositUsd,
  status: l.status,
  reason: l.reason ?? null,
  signature: l.signature ?? null,
  loss: l.loss ?? null,
});

/** What the user sees before and after signing: what goes in, what comes out, and what it costs. */
export function summarize(legs: FundLeg[]) {
  const live = legs.filter((l) => l.status !== "blocked");
  const inUsd = live.reduce((s, l) => s + (l.inUsd ?? 0), 0);
  const outUsd = live.reduce((s, l) => s + (l.outUsd ?? 0), 0);
  const depositUsd = live.reduce((s, l) => s + l.depositUsd, 0);
  return {
    swaps: live.length,
    /** Not in this trade. `overridable`: only its price kept it out, and the user may accept it. */
    blocked: legs.filter((l) => l.status === "blocked").map((l) => ({ ticker: l.ticker, reason: l.reason ?? null, loss: l.loss ?? null, overridable: !!l.overridable })),
    inUsd,
    outUsd,
    /** Comes back when the token accounts are closed. */
    depositUsd,
    /** Fee and spread: gone. */
    costUsd: Math.max(0, inUsd - outUsd - depositUsd),
  };
}

const publicOrder = (o: FundOrder) => ({
  id: o.id,
  slug: o.slug,
  kind: o.kind,
  status: o.status,
  createdAt: o.createdAt,
  finishedAt: o.finishedAt,
  legs: o.legs.map(publicLeg),
  summary: summarize(o.legs),
});

/**
 * Buying and selling Tape funds from the user's own Tape wallet. A quote prices one swap per
 * holding and hands back the transactions; the browser signs them all at once and sends them to
 * /execute. Tape never signs here: only the weekday rebalance does, for users who turned it on.
 */
export const fundTradeRoutes = ({ db, jupiter, signer }: AppDeps) => {
  const users = usersRepo(db);
  const funds = fundsRepo(db);
  const positions = positionsRepo(db);

  const me = async (privyDid: string) => {
    const user = await users.findByDid(privyDid);
    if (!user?.walletAddress) throw new HttpError(400, "BAD_REQUEST", "Your Tape wallet isn't set up yet. Sign in again and retry.");
    return user as typeof user & { walletAddress: string };
  };

  const basket = async (slug: string) => {
    const def = fundBySlug(slug);
    const row = def ? await funds.latestBasket(def.slug) : null;
    if (!def || !row) throw notFound("No such fund");
    return row;
  };

  return new Hono<AppEnv>()
    .get("/signer", (c) => c.json({ signerId: signer?.signerId ?? null }))

    .get("/:slug/position", validate("param", slugParam), async (c) => {
      const { slug } = c.req.valid("param");
      const user = await me(c.get("auth").privyDid);
      const [p, row] = await Promise.all([positions.get(user.id, slug), basket(slug)]);
      const units = p?.units ?? {};
      const prices = await pricesFor(jupiter, Object.keys(units));
      const tickers = new Map(row.holdings.map((h) => [h.mint, h.ticker]));
      const holdings = Object.entries(units).map(([mint, raw]) => ({
        mint,
        ticker: tickers.get(mint) ?? null,
        valueUsd: prices.has(mint) ? Number(raw) * prices.get(mint)!.usdPerRaw : null,
      }));
      const recent = await positions.recentOrders(user.id, slug, 5);
      return c.json({
        valueUsd: holdings.reduce((s, h) => s + (h.valueUsd ?? 0), 0),
        netDepositUsd: p?.netDepositUsd ?? 0,
        holdings,
        autoRebalance: p?.autoRebalance ?? false,
        rebalancedAt: p?.rebalancedAt ?? null,
        orders: recent.map(publicOrder),
      });
    })

    .post(
      "/:slug/quote",
      validate("param", slugParam),
      validate(
        "json",
        z.discriminatedUnion("side", [
          // acceptWorse: the user saw which stocks had no fair price and chose to trade them anyway.
          z.object({ side: z.literal("buy"), amount: baseUnits, acceptWorse: z.boolean().default(false) }),
          z.object({ side: z.literal("sell"), fraction: z.number().gt(0).max(1), acceptWorse: z.boolean().default(false) }),
        ]),
      ),
      async (c) => {
        const { slug } = c.req.valid("param");
        const body = c.req.valid("json");
        const user = await me(c.get("auth").privyDid);
        const row = await basket(slug);

        let specs;
        if (body.side === "buy") {
          if (!row.listed) throw new HttpError(400, "BAD_REQUEST", "This fund isn't open for buying today");
          specs = planBuy(row.holdings, BigInt(body.amount));
        } else {
          const p = await positions.get(user.id, slug);
          specs = planSell(p?.units ?? {}, new Map(row.holdings.map((h) => [h.mint, h.ticker])), body.fraction);
        }

        const { legs, transactions } = await quoteLegs(jupiter, user.walletAddress, specs, body.acceptWorse ? TRADE.hardMaxLoss : TRADE.maxLoss);
        if (!transactions.size) throw new HttpError(502, "UPSTREAM_ERROR", "No stock in this fund can be traded right now. Try again during US market hours.");
        const order = await positions.createOrder({ userId: user.id, slug, kind: body.side, wallet: user.walletAddress, legs });

        return c.json({
          order: publicOrder(order),
          transactions: legs.flatMap((l) => (l.requestId && transactions.has(l.requestId) ? [{ requestId: l.requestId, ticker: l.ticker, transaction: transactions.get(l.requestId)! }] : [])),
        });
      },
    )

    .post(
      "/orders/:id/execute",
      validate("param", z.object({ id: z.string().uuid() })),
      validate(
        "json",
        z.object({
          signed: z
            .array(
              z.object({
                requestId: z.string().regex(/^[\w-]{1,200}$/),
                signedTransaction: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/, "must be base64").max(10_000),
              }),
            )
            .min(1)
            .max(60),
        }),
      ),
      async (c) => {
        const user = await me(c.get("auth").privyDid);
        const order = await positions.order(c.req.valid("param").id, user.id);
        if (!order) throw notFound("No such order");
        if (!(await positions.claimOrder(order.id))) throw new HttpError(400, "BAD_REQUEST", "This order was already sent");

        const signed = new Map(c.req.valid("json").signed.map((s) => [s.requestId, s.signedTransaction]));
        const legs = await executeLegs(jupiter, order.legs, signed);
        const status = orderStatus(legs);
        await positions.finishOrder(order.id, legs, status);

        const p = await positions.get(user.id, order.slug);
        const { units, usdcIn, usdcOut } = applyLegs(p?.units ?? {}, legs);
        if (usdcIn || usdcOut) await positions.applyTrade(user.id, order.slug, units, usdcIn - usdcOut);

        return c.json({ order: publicOrder({ ...order, legs, status, finishedAt: new Date() }) });
      },
    )

    .post("/:slug/auto", validate("param", slugParam), validate("json", z.object({ enabled: z.boolean() })), async (c) => {
      const { slug } = c.req.valid("param");
      const { enabled } = c.req.valid("json");
      const user = await me(c.get("auth").privyDid);
      await basket(slug);
      if (!enabled) {
        await positions.setAutoRebalance(user.id, slug, false, null);
        return c.json({ autoRebalance: false });
      }
      if (!signer) throw new HttpError(400, "BAD_REQUEST", "Automatic rebalancing isn't set up on this server");
      const walletId = await signer.walletIdFor(user.walletAddress);
      if (!walletId) throw new HttpError(400, "BAD_REQUEST", "Tape's signer isn't on your wallet yet. Approve it and try again.");
      await positions.setAutoRebalance(user.id, slug, true, walletId);
      return c.json({ autoRebalance: true });
    });
};
