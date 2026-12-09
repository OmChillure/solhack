import { Hono } from "hono";
import { z } from "zod";
import { fundsRepo } from "../db/funds";
import { usersRepo } from "../db/users";
import { notFound } from "../lib/errors";
import { solAddress } from "../lib/schemas";
import { validate } from "../lib/validate";
import { CHART_DAYS, loadPortfolio, valueHistory } from "../services/portfolio";
import type { AppDeps, AppEnv } from "../types";

/** The signed-in user's Tape wallet: what it holds, its profit and loss, and its value over time. */
export const portfolioRoutes = ({ db, coingecko }: AppDeps) => {
  const users = usersRepo(db);
  const funds = fundsRepo(db);

  // Only ever the user's own wallet, read from their account, never an address from the request.
  const portfolioOf = async (privyDid: string) => {
    const wallet = (await users.findByDid(privyDid))?.walletAddress;
    if (!wallet || !solAddress.safeParse(wallet).success) throw notFound("Your Tape wallet isn't set up yet");
    return loadPortfolio(coingecko, wallet, (mints) => funds.tokensByMint(mints));
  };

  return new Hono<AppEnv>()
    .get("/", async (c) => c.json(await portfolioOf(c.get("auth").privyDid)))

    .get("/chart", validate("query", z.object({ days: z.enum(CHART_DAYS).default("30") })), async (c) => {
      const raw = c.req.valid("query").days;
      const days = raw === "max" ? "max" : Number(raw);
      const portfolio = await portfolioOf(c.get("auth").privyDid);
      return c.json({ days, ...(await valueHistory(coingecko, portfolio, days)) });
    });
};
