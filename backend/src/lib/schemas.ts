import { z } from "zod";

/** Shared query/param validators. Everything arrives as strings from the URL. */
export const bool = z.enum(["true", "false"]).transform((v) => v === "true");
export const cgId = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,199}$/i, "must be a CoinGecko id");
export const cgIds = z.string().regex(/^[a-z0-9._-]+(,[a-z0-9._-]+){0,249}$/i, "comma-separated CoinGecko ids");
export const network = z.string().regex(/^[a-z0-9_-]{1,64}$/, "must be a network id such as solana");
/** Solana base58 mints, EVM 0x addresses, TON etc. — strict charset, sane length. */
export const address = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/, "must be a token/pool address");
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
export const ohlcvTimeframe = z.enum(["day", "hour", "minute", "second"]);
