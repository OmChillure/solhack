import { Hono } from "hono";
import { z } from "zod";
import { bool, cgId, cgIds, days, marketOrder, page, perPage, priceChangePct } from "../lib/schemas";
import { HttpError } from "../lib/errors";
import { validate } from "../lib/validate";
import { TTL } from "../services/coingecko";
import type { CoinInfo, TokenInfo } from "../services/coingecko-types";
import type { AppDeps, AppEnv } from "../types";

const vsCurrency = z.string().regex(/^[a-z]{2,10}$/).default("usd");

/** CoinGecko platform id → GeckoTerminal network id. */
const NETWORKS: [platform: string, network: string][] = [
  ["solana", "solana"],
  ["ethereum", "eth"],
  ["base", "base"],
  ["binance-smart-chain", "bsc"],
  ["arbitrum-one", "arbitrum"],
];

type Cg = AppDeps["coingecko"];

const coinInfo = (cg: Cg, id: string) =>
  cg.get<CoinInfo>(`/coins/${id}`, { localization: false, tickers: false, market_data: false, community_data: false, developer_data: false }, TTL.static);

/** Runs `load` on every chain the token lives on; chains with no on-chain data are skipped. */
async function perChain<T>(coin: CoinInfo, load: (network: string, address: string) => Promise<T>) {
  const runs = NETWORKS.filter(([platform]) => coin.platforms?.[platform]).map(async ([platform, network]) => {
    const address = coin.platforms![platform]!;

    try {
      return { network, address, value: await load(network, address) };
    } catch (err) {
      if (err instanceof HttpError && err.code === "NOT_FOUND") return null;
      throw err;
    }
  });

  return (await Promise.all(runs)).filter((r) => r !== null);
}

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, "").trim();

/** Token prices on their own: also served without sign-in under /api/public (the watchlist uses it signed out). */
export const coinMarketRoutes = ({ coingecko: cg }: AppDeps) =>
  new Hono<AppEnv>()
    .get(
      "/markets",
      validate(
        "query",
        z.object({
          vs_currency: vsCurrency,
          category: z.string().regex(/^[a-z0-9-]{1,100}$/).optional(),
          ids: cgIds.optional(),
          order: marketOrder,
          per_page: perPage,
          page,
          sparkline: bool.optional(),
          price_change_percentage: priceChangePct,
        }),
      ),
      async (c) => c.json(await cg.get("/coins/markets", c.req.valid("query"), TTL.market)),
    );

export const coinRoutes = (deps: AppDeps) => {
  const { coingecko: cg } = deps;
  return new Hono<AppEnv>()
    .get(
      "/:id",
      validate("param", z.object({ id: cgId })),
      validate("query", z.object({ sparkline: bool.default(false) })),
      async (c) =>
        c.json(
          await cg.get(
            `/coins/${c.req.valid("param").id}`,
            {
              localization: false,
              tickers: false,
              community_data: false,
              developer_data: false,
              market_data: true,
              sparkline: c.req.valid("query").sparkline,
            },
            TTL.market,
          ),
        ),
    )
    .get(
      "/:id/chart",
      validate("param", z.object({ id: cgId })),
      validate("query", z.object({ vs_currency: vsCurrency, days, interval: z.enum(["hourly", "daily"]).optional() })),
      async (c) => c.json(await cg.get(`/coins/${c.req.valid("param").id}/market_chart`, c.req.valid("query"), TTL.slow)),
    )

    .get("/:id/profile", validate("param", z.object({ id: cgId })), async (c) => {
      const { id } = c.req.valid("param");
      const coin = await coinInfo(cg, id);

      const infos = await perChain(coin, (network, address) => cg.get<TokenInfo>(`/onchain/networks/${network}/tokens/${address}/info`, {}, TTL.slow));

      // Report the chain where most people hold the token.
      const best = infos.sort((a, b) => (b.value.data?.attributes?.holders?.count ?? 0) - (a.value.data?.attributes?.holders?.count ?? 0))[0];
      const a = best?.value.data?.attributes;
      const top10 = Number(a?.holders?.distribution_percentage?.top_10);

      return c.json({
        categories: coin.categories ?? [],
        notices: [coin.public_notice, ...(coin.additional_notices ?? [])].filter((n): n is string => !!n).map(stripHtml),
        homepage: coin.links?.homepage?.find(Boolean) ?? null,
        onchain:
          best && a
            ? {
                network: best.network,
                address: best.address,
                gtScore: a.gt_score ?? null,
                verified: !!a.gt_verified,
                holders: a.holders?.count ?? null,
                top10Pct: Number.isFinite(top10) ? top10 : null,
                mintAuthority: a.mint_authority ?? null,
                freezeAuthority: a.freeze_authority ?? null,
                honeypot: a.is_honeypot ?? null,
              }
            : null,
      });
    })

    .get("/:id/news", validate("param", z.object({ id: cgId })), async (c) =>
      c.json(await cg.get("/news", { coin_id: c.req.valid("param").id, per_page: 10 }, TTL.slow)),
    );
};
