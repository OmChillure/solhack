/** Minimal response shapes for the endpoints whose fields the backend itself reads. */

export interface RwaToken {
  id: string;
  symbol: string;
  name: string;
  /** chain id → contract / mint address, e.g. { solana: "XsDo…" } */
  platforms?: Record<string, string>;
  issuer_details?: { id: string; name: string };
}

export interface RwaDetail {
  id: string;
  symbol: string;
  name: string;
  asset_type: "stock" | "commodity" | "etf";
  tokens?: RwaToken[];
}

export interface RwaMarketChart {
  tokenized_prices: [number, number][];
  tokenized_market_caps: [number, number][];
  tokenized_total_volumes: [number, number][];
}

export interface Category {
  id: string;
  name: string;
  market_cap: number | null;
  market_cap_change_24h: number | null;
  volume_24h: number | null;
  top_3_coins: string[];
  top_3_coins_id?: string[];
  updated_at: string;
}
