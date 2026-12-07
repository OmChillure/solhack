/** [unix seconds, open, high, low, close, volume USD] */
export type OhlcvRow = [number, number, number, number, number, number];

/** Rows come newest first. */
export interface Ohlcv {
  data?: { attributes?: { ohlcv_list?: OhlcvRow[] } };
}

export interface CoinInfo {
  platforms?: Record<string, string>;
  categories?: string[];
  public_notice?: string | null;
  additional_notices?: string[];
  links?: { homepage?: string[] };
}

export interface TokenInfo {
  data?: {
    attributes?: {
      gt_score?: number | null;
      gt_verified?: boolean;
      holders?: { count?: number; distribution_percentage?: { top_10?: string } };
      mint_authority?: string | null;
      freeze_authority?: string | null;
      is_honeypot?: string | boolean | null;
    };
  };
}
