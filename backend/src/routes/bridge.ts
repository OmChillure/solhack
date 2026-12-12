import { Hono } from "hono";
import { z } from "zod";
import { HttpError } from "../lib/errors";
import { baseUnits, evmAddress, solAddress } from "../lib/schemas";
import { validate } from "../lib/validate";
import type { AppDeps, AppEnv } from "../types";

/**
 * Chains a Tape wallet can send to, by LI.FI chain key. The Tape wallet is a Solana wallet, so
 * Solana is always the source; Solana as the destination is a swap to a Solana address.
 */
export const BRIDGE_CHAINS = ["SOL", "ETH", "BAS", "ARB", "OPT", "POL", "BSC"] as const;

/** The destination token and address are Solana ones on Solana, EVM ones elsewhere. */
const quoteQuery = z
  .object({
    toChain: z.enum(BRIDGE_CHAINS),
    fromToken: solAddress,
    toToken: z.string(),
    fromAmount: baseUnits,
    fromAddress: solAddress,
    toAddress: z.string(),
    slippage: z.coerce.number().min(0.0001).max(0.05).default(0.005),
  })
  .superRefine((q, ctx) => {
    const shape = q.toChain === "SOL" ? solAddress : evmAddress;
    for (const key of ["toToken", "toAddress"] as const) {
      const r = shape.safeParse(q[key]);
      if (!r.success) ctx.addIssue({ code: "custom", path: [key], message: r.error.issues[0]?.message ?? "is invalid" });
    }
    if (q.toChain === "SOL" && q.toToken === q.fromToken) ctx.addIssue({ code: "custom", path: ["toToken"], message: "must differ from fromToken: the same token on Solana is a plain transfer" });
  });


const sumUsd = (costs: { amountUSD?: string }[] = []) => costs.reduce((s, c) => s + (Number(c.amountUSD) || 0), 0);

/** Swaps through LI.FI from the user's Tape wallet on Solana: to another chain, or to another token on Solana. */
export const bridgeRoutes = ({ lifi }: AppDeps) =>
  new Hono<AppEnv>()
    .get(
      "/quote",
      validate("query", quoteQuery),
      async (c) => {
        const q = c.req.valid("query");
        const quote = await lifi.quote({ ...q, fromChain: "SOL" });
        const tx = quote.transactionRequest?.data;
        if (!tx) throw new HttpError(502, "UPSTREAM_ERROR", "LI.FI returned a quote without a transaction");
        // The user signs whatever comes back: it must move their tokens to the address they gave.
        // EVM addresses are case-insensitive; Solana ones are not.
        const same = (a: string | undefined, b: string) => (b.startsWith("0x") ? a?.toLowerCase() === b.toLowerCase() : a === b);
        const a = quote.action;
        if (!same(a.fromToken.address, q.fromToken) || !same(a.toToken.address, q.toToken) || !same(a.toAddress, q.toAddress) || quote.estimate.fromAmount !== q.fromAmount) {
          throw new HttpError(502, "UPSTREAM_ERROR", "LI.FI's quote doesn't match the transfer requested");
        }

        const token = (t: (typeof quote.action)["fromToken"]) => ({
          address: t.address,
          symbol: t.symbol,
          decimals: t.decimals,
          priceUSD: t.priceUSD ? Number(t.priceUSD) : null,
          logo: t.logoURI ?? null,
        });

        return c.json({
          id: quote.id,
          route: quote.toolDetails?.name ?? quote.tool,
          routeLogo: quote.toolDetails?.logoURI ?? null,
          fromToken: token(quote.action.fromToken),
          toToken: token(quote.action.toToken),
          fromAmount: quote.estimate.fromAmount,
          toAmount: quote.estimate.toAmount,
          toAmountMin: quote.estimate.toAmountMin,
          fromAmountUSD: quote.estimate.fromAmountUSD ? Number(quote.estimate.fromAmountUSD) : null,
          toAmountUSD: quote.estimate.toAmountUSD ? Number(quote.estimate.toAmountUSD) : null,
          feesUSD: sumUsd(quote.estimate.feeCosts),
          gasUSD: sumUsd(quote.estimate.gasCosts),
          durationSec: quote.estimate.executionDuration ?? null,
          transaction: tx,
        });
      },
    )
    .get(
      "/status",
      validate("query", z.object({ txHash: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/, "must be a Solana signature"), toChain: z.enum(BRIDGE_CHAINS) })),
      async (c) => {
        const { txHash, toChain } = c.req.valid("query");
        const s = await lifi.status({ txHash, fromChain: "SOL", toChain });
        return c.json({
          status: s.status,
          message: s.substatusMessage ?? null,
          receivingTx: s.receiving?.txLink ?? null,
          explorer: s.lifiExplorerLink ?? `https://scan.li.fi/tx/${txHash}`,
        });
      },
    );
