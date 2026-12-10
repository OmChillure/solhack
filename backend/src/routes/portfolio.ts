import { Hono } from "hono";
import { z } from "zod";
import { fundsRepo } from "../db/funds";
import { positionsRepo } from "../db/positions";
import { usersRepo } from "../db/users";
import { notFound } from "../lib/errors";
import { solAddress } from "../lib/schemas";
import { validate } from "../lib/validate";
import { fundBySlug } from "../services/funds/baskets";
import { CHART_DAYS, CHART_SCOPES, loadPortfolio, valueHistory, type WalletBalance } from "../services/portfolio";
import type { AppDeps, AppEnv } from "../types";

/** The wallet's token balances, read by the browser straight from Solana. */
const balances = z
  .array(z.object({ mint: solAddress, amount: z.string().regex(/^\d{1,40}$/), decimals: z.number().int().min(0).max(18) }))
  .max(300);

/**
 * The signed-in user's Tape wallet: what it holds and its value over time. The browser reads the
 * balances from Solana itself (each user on their own RPC quota, and a trade shows at once) and
 * sends them here to be priced, sorted into stocks, funds and cash, and charted.
 */
export const portfolioRoutes = ({ db, coingecko, jupiter }: AppDeps) => {
  const users = usersRepo(db);
  const funds = fundsRepo(db);
  const positions = positionsRepo(db);

  const portfolioOf = async (privyDid: string, held: WalletBalance[]) => {
    const user = await users.findByDid(privyDid);
    const wallet = user?.walletAddress;
    if (!user || !wallet || !solAddress.safeParse(wallet).success) throw notFound("Your Tape wallet isn't set up yet");
    // The tokens bought through a fund show as that fund, not as loose stocks.
    const open = (await positions.forUser(user.id)).filter((p) => Object.keys(p.units).length);
    return loadPortfolio({
      jupiter,
      wallet,
      balances: held,
      stockTokens: (mints) => funds.tokensByMint(mints),
      positions: open.map((p) => ({ slug: p.slug, name: fundBySlug(p.slug)?.name ?? p.slug, units: p.units, netDepositUsd: p.netDepositUsd })),
    });
  };

  return new Hono<AppEnv>()
    .post("/", validate("json", z.object({ balances })), async (c) => c.json(await portfolioOf(c.get("auth").privyDid, c.req.valid("json").balances)))

    .post("/chart", validate("json", z.object({ balances, days: z.enum(CHART_DAYS).default("30"), scope: z.enum(CHART_SCOPES).default("all") })), async (c) => {
      const body = c.req.valid("json");
      const days = body.days === "max" ? "max" : Number(body.days);
      const portfolio = await portfolioOf(c.get("auth").privyDid, body.balances);
      return c.json({ days, ...(await valueHistory(coingecko, portfolio, days, body.scope)) });
    });
};
