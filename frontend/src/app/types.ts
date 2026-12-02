/** Response shapes for the backend (which passes CoinGecko payloads through). */

export type AssetType = 'stock' | 'commodity' | 'etf'

export interface TokenizedMarketData {
  current_price: number | null
  market_cap: number | null
  total_volume: number | null
  high_24h: number | null
  low_24h: number | null
  price_change_24h: number | null
  price_change_percentage_24h: number | null
  market_cap_change_percentage_24h?: number | null
  price_change_percentage_1h_in_currency?: number | null
  price_change_percentage_7d_in_currency?: number | null
  price_change_percentage_30d_in_currency?: number | null
  last_updated?: string
  sparkline_in_7d?: { price: number[] }
}

export interface RwaMarket {
  id: string
  symbol: string
  name: string
  asset_type: AssetType
  image: string
  tokenized_market_data: TokenizedMarketData | null
}

export interface RwaListItem {
  id: string
  symbol: string
  name: string
  asset_type: AssetType
}

export interface RwaToken {
  id: string
  symbol: string
  name: string
  platforms?: Record<string, string>
  issuer_details?: { id: string; name: string }
}

export interface RwaDetail {
  id: string
  symbol: string
  name: string
  asset_type: AssetType
  image: { thumb: string; small: string; large: string }
  web_slug: string
  tokens?: RwaToken[]
  tokenized_market_data?: TokenizedMarketData
  last_updated: string
}

export type Series = [number, number][]

export interface ChartResponse {
  source?: { kind: 'rwa' | 'token'; id: string; name?: string }
  prices: Series
  market_caps: Series
  total_volumes: Series
}

export interface Ticker {
  base: string
  target: string
  market: { name: string; identifier: string; logo?: string }
  last: number
  converted_last: { usd: number }
  converted_volume: { usd: number }
  bid_ask_spread_percentage: number | null
  trade_url: string | null
  coin_id: string
  is_stale: boolean
  is_anomaly: boolean
  cost_to_move_up_usd?: number
  cost_to_move_down_usd?: number
}

export interface CoinMarket {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number | null
  market_cap: number | null
  market_cap_rank: number | null
  total_volume: number | null
  price_change_percentage_24h: number | null
  price_change_percentage_7d_in_currency?: number | null
  sparkline_in_7d?: { price: number[] }
}

export interface CoinDetail {
  id: string
  symbol: string
  name: string
  image: { thumb: string; small: string; large: string }
  platforms: Record<string, string>
  categories: string[]
  description?: { en?: string }
  market_data: {
    current_price: { usd?: number }
    market_cap: { usd?: number }
    total_volume: { usd?: number }
    price_change_percentage_24h: number | null
    high_24h: { usd?: number }
    low_24h: { usd?: number }
  }
}

export interface Category {
  id: string
  name: string
  market_cap: number | null
  market_cap_change_24h: number | null
  volume_24h: number | null
  top_3_coins: string[]
}

export interface SearchResult {
  coins: { id: string; name: string; symbol: string; thumb: string; market_cap_rank: number | null }[]
  rwas?: { id: string; name: string; symbol: string; asset_type: AssetType }[]
}

/* ── On-chain (JSON:API) ─────────────────────────────────── */

export interface Rel {
  data: { id: string; type: string } | null
}

export interface Pool {
  id: string
  type: 'pool'
  attributes: {
    name: string
    address: string
    base_token_price_usd: string | null
    quote_token_price_usd: string | null
    reserve_in_usd: string | null
    fdv_usd: string | null
    market_cap_usd: string | null
    pool_created_at: string | null
    volume_usd: { h24?: string | null; h6?: string | null; h1?: string | null }
    price_change_percentage: { h24?: string | null; h1?: string | null }
    transactions: { h24?: { buys: number; sells: number; buyers?: number; sellers?: number } }
  }
  relationships: { base_token?: Rel; quote_token?: Rel; dex?: Rel; network?: Rel }
}

export interface Included {
  id: string
  type: 'token' | 'dex' | 'network'
  attributes: { name: string; symbol?: string; address?: string; image_url?: string | null }
}

export interface PoolsResponse {
  data: Pool[]
  included?: Included[]
}

export interface OnchainToken {
  data: {
    id: string
    attributes: {
      address: string
      name: string
      symbol: string
      image_url: string | null
      coingecko_coin_id: string | null
      price_usd: string | null
      fdv_usd: string | null
      market_cap_usd: string | null
      total_reserve_in_usd: string | null
      volume_usd: { h24: string | null }
      normalized_total_supply?: string | null
    }
  }
  included?: Pool[]
}

export interface Trade {
  id: string
  attributes: {
    tx_hash: string
    tx_from_address: string
    kind: 'buy' | 'sell'
    volume_in_usd: string
    price_to_in_usd: string
    price_from_in_usd: string
    block_timestamp: string
  }
}

export interface Holder {
  rank: number
  address: string
  label: string | null
  amount: string
  percentage: string
  value: string
  explorer_url?: string
}

export interface HoldersResponse {
  data: { attributes: { holders: Holder[]; last_updated_at: string } }
}

/* ── App data (Supabase) ─────────────────────────────────── */

export type WatchKind = 'rwa' | 'coin' | 'token'

export interface WatchItem {
  id: string
  kind: WatchKind
  assetId: string
  label: string | null
  createdAt: string
}

export interface AppUser {
  id: string
  privyDid: string
  walletAddress: string | null
  email: string | null
  createdAt: string
  lastSeenAt: string
}
