import { z } from "zod";

export const bool = z.enum(["true", "false"]).transform((v) => v === "true");
export const cgId = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,199}$/i, "must be a CoinGecko id");
export const cgIds = z.string().regex(/^[a-z0-9._-]+(,[a-z0-9._-]+){0,249}$/i, "comma-separated CoinGecko ids");
export const page = z.coerce.number().int().min(1).max(500).optional();
export const perPage = z.coerce.number().int().min(1).max(250).optional();
export const days = z.string().regex(/^(\d{1,4}|max)$/, "integer or 'max'").default("7");

const pctWindow = "(1h|24h|7d|14d|30d|200d|1y)";
export const priceChangePct = z
  .string()
  .regex(new RegExp(`^${pctWindow}(,${pctWindow})*$`), "comma list of 1h,24h,7d,14d,30d,200d,1y")
  .optional();

export const marketOrder = z
  .enum(["market_cap_asc", "market_cap_desc", "volume_asc", "volume_desc", "id_asc", "id_desc"])
  .optional();

export const assetType = z.enum(["stock", "commodity", "etf"]).optional();

/** A Solana address or mint: base58, 32–44 characters. */
export const solAddress = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "must be a Solana address");
export const evmAddress = z.string().regex(/^0x[0-9a-fA-F]{40}$/, "must be an EVM address (0x…)");
/** A token amount in its smallest unit. */
export const baseUnits = z.string().regex(/^[1-9]\d{0,30}$/, "must be a whole number of base units");
