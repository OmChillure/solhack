import { Hono } from "hono";
import { TTL } from "../services/coingecko";
import type { Category } from "../services/coingecko-types";
import type { AppDeps, AppEnv } from "../types";

export const RWA_CATEGORY_IDS = [
  "real-world-assets-rwa",
  "tokenized-stock",
  "xstocks-ecosystem",
  "bstocks-ecosystem",
  "ondo-tokenized-assets",
  "tokenized-pre-ipo-stocks",
  "tokenized-exchange-traded-funds-etfs",
  "tokenized-gold",
  "tokenized-commodities",
  "tokenized-treasury-bills-t-bills",
  "tokenized-treasury-bonds-t-bonds",
  "robinhood-chain-stocks-ecosystem",
];
const RWA_NAME = /tokeni[sz]ed|real world|\brwa\b|xstock|bstock|treasur|stocks? ecosystem/i;

export const marketRoutes = ({ coingecko: cg }: AppDeps) =>
  new Hono<AppEnv>()
    .get("/rwa-categories", async (c) => {
      const all = await cg.get<Category[]>("/coins/categories", { order: "market_cap_desc" }, TTL.slow);
      const wanted = new Set(RWA_CATEGORY_IDS);

      return c.json(all.filter((cat) => wanted.has(cat.id) || RWA_NAME.test(cat.name)));
    });
