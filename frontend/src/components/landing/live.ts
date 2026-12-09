import { useEffect, useState } from "react";
import { env } from "../../app/env";
import { ASSETS_SNAPSHOT, FUNDS_SNAPSHOT, type LandingAsset, type LandingFund } from "./snapshot";

/** Loads a public endpoint once; keeps the snapshot if it fails, so the landing never shows an empty section. */
function useLive<T>(path: string, fallback: T, map: (raw: unknown) => T | null): T {
  const [data, setData] = useState(fallback);
  useEffect(() => {
    let off = false;
    fetch(env.apiUrl + path)
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        const next = raw ? map(raw) : null;
        if (!off && next) setData(next);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return data;
}

type RawFund = Omit<LandingFund, "top"> & { listed: boolean; top: { ticker: string; symbol: string; icon: string | null; weight: number }[] };

export const useFunds = () =>
  useLive<LandingFund[]>("/api/public/funds", FUNDS_SNAPSHOT, (raw) => {
    const funds = (raw as { funds?: RawFund[] }).funds?.filter((f) => f.listed);
    if (!funds?.length) return null;
    return funds.map((f) => ({
      slug: f.slug,
      name: f.name,
      tagline: f.tagline,
      holdingsCount: f.holdingsCount,
      change30d: f.change30d,
      change90d: f.change90d,
      change180d: f.change180d,
      change365d: f.change365d,
      top: f.top.slice(0, 5).map((t) => ({ ticker: t.ticker, symbol: t.symbol, icon: t.icon, weight: t.weight })),
    }));
  });

type RawAsset = {
  id: string;
  name: string;
  symbol: string;
  asset_type: string;
  image: string | null;
  tokenized_market_data?: {
    current_price?: number | null;
    price_change_percentage_24h?: number | null;
    price_change_percentage_7d_in_currency?: number | null;
    sparkline_in_7d?: { price?: number[] } | null;
  } | null;
};

const ASSET_IDS = ASSETS_SNAPSHOT.map((a) => a.id);

export const useAssets = () =>
  useLive<LandingAsset[]>(
    `/api/public/rwa/markets?ids=${ASSET_IDS.join(",")}&sparkline=true&price_change_percentage=7d`,
    ASSETS_SNAPSHOT,
    (raw) => {
      const list = raw as RawAsset[];
      if (!Array.isArray(list) || !list.length) return null;
      return [...list]
        .sort((a, b) => ASSET_IDS.indexOf(a.id) - ASSET_IDS.indexOf(b.id))
        .map((r) => {
          const m = r.tokenized_market_data ?? {};
          const sp = m.sparkline_in_7d?.price ?? [];
          const step = Math.max(1, Math.floor(sp.length / 42));
          return {
            id: r.id,
            name: r.name,
            symbol: r.symbol.toUpperCase(),
            type: r.asset_type,
            image: r.image,
            price: m.current_price ?? null,
            change24h: m.price_change_percentage_24h ?? null,
            change7d: m.price_change_percentage_7d_in_currency ?? null,
            spark: sp.filter((_, i) => i % step === 0),
          };
        });
    },
  );
