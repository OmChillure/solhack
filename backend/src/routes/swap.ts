import { Hono } from "hono";
import { z } from "zod";
import { HttpError } from "../lib/errors";
import { baseUnits, solAddress } from "../lib/schemas";
import { validate } from "../lib/validate";
import { lossOf, solUsd } from "../services/funds/trade";
import type { JupiterToken } from "../services/jupiter";
import type { AppDeps, AppEnv } from "../types";

/**
 * An order losing more than this share of its value is refused: when no market maker quotes a
 * stock token, Jupiter can fall back to a thin pool that keeps most of the trade.
 */
const MAX_LOSS = 0.05;

/**
 * Swaps on Solana through Jupiter (stock tokens and anything else). The order carries an unsigned
 * transaction; the user's wallet signs it in the browser and /execute hands it to Jupiter, which
 * adds the market maker's signature when there is one and lands it. This server never signs.
 */
export const swapRoutes = ({ jupiter }: AppDeps) => {
  // Decimals and symbols never change, so they're kept, up to a bound (any signed-in user can ask
  // about any mint).
  const known = new Map<string, JupiterToken>();
  const tokens = async (mints: string[]) => {
    const missing = mints.filter((m) => !known.has(m));
    if (missing.length) {
      if (known.size > 5_000) known.clear();
      for (const [mint, t] of await jupiter.tokens(missing)) known.set(mint, t);
    }
    return mints.map((m) => {
      const t = known.get(m);
      if (!t) throw new HttpError(400, "BAD_REQUEST", `Unknown token ${m}`);
      return t;
    });
  };

  return new Hono<AppEnv>()
    .get(
      "/order",
      validate(
        "query",
        z.object({
          inputMint: solAddress,
          outputMint: solAddress,
          amount: baseUnits,
          taker: solAddress,
        }),
      ),
      async (c) => {
        const q = c.req.valid("query");
        if (q.inputMint === q.outputMint) throw new HttpError(400, "BAD_REQUEST", "Pick two different tokens");

        const [order, [input, output], sol] = await Promise.all([jupiter.order(q), tokens([q.inputMint, q.outputMint]), solUsd(jupiter)]);
        if (!order.transaction) throw new HttpError(502, "UPSTREAM_ERROR", "Jupiter returned an order without a transaction");
        // The user signs whatever comes back: it must be the swap they asked for.
        if (order.inputMint !== q.inputMint || order.outputMint !== q.outputMint || order.inAmount !== q.amount || !(BigInt(order.outAmount || "0") > 0n)) {
          throw new HttpError(502, "UPSTREAM_ERROR", "Jupiter's order doesn't match the swap requested");
        }
        const loss = lossOf(order, sol);
        if (loss !== null && loss > MAX_LOSS) {
          throw new HttpError(502, "UPSTREAM_ERROR", `The best price right now is ${(loss * 100).toFixed(1)}% below fair value, so this swap is blocked. Try a smaller amount, or again during US market hours.`);
        }

        const token = (t: JupiterToken) => ({ mint: t.id, symbol: t.symbol, decimals: t.decimals, priceUSD: t.usdPrice ?? null, icon: t.icon ?? null });
        const networkLamports = (order.signatureFeeLamports ?? 0) + (order.prioritizationFeeLamports ?? 0) + (order.rentFeeLamports ?? 0);

        return c.json({
          requestId: order.requestId,
          /** "Market maker" for a JupiterZ fill (price guaranteed), otherwise the on-chain route. */
          route: order.router === "jupiterz" ? "Market maker" : order.router === "metis" ? "Jupiter" : order.router,
          inputToken: token(input!),
          outputToken: token(output!),
          inAmount: order.inAmount,
          outAmount: order.outAmount,
          minOutAmount: order.otherAmountThreshold,
          inUsd: order.inUsdValue ?? null,
          outUsd: order.outUsdValue ?? null,
          feeBps: order.feeBps,
          gasless: order.gasless ?? false,
          networkFeeLamports: order.gasless ? 0 : networkLamports,
          transaction: order.transaction,
        });
      },
    )
    .post(
      "/execute",
      validate(
        "json",
        z.object({
          signedTransaction: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/, "must be base64").max(10_000),
          requestId: z.string().regex(/^[\w-]{1,200}$/, "must be a Jupiter request id"),
        }),
      ),
      async (c) => {
        const { signedTransaction, requestId } = c.req.valid("json");
        const result = await jupiter.execute(signedTransaction, requestId);
        if (result.status !== "Success") {
          throw new HttpError(502, "UPSTREAM_ERROR", result.error ?? "The swap failed", { code: result.code, signature: result.signature });
        }
        return c.json({ signature: result.signature });
      },
    );
};
