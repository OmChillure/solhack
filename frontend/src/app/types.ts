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

export interface Candle {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface OhlcvResponse {
  network: string
  address: string
  candles: Candle[]
}

export interface TokenProfile {
  categories: string[]
  notices: string[]
  homepage: string | null
  onchain: {
    network: string
    address: string
    gtScore: number | null
    verified: boolean
    holders: number | null
    top10Pct: number | null
    mintAuthority: string | null
    freezeAuthority: string | null
    honeypot: string | boolean | null
  } | null
}

export interface NewsItem {
  title: string
  url: string
  image: string | null
  author: string | null
  posted_at: string
  source_name: string | null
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

/* ── App data (Supabase) ─────────────────────────────────── */

export type WatchKind = 'rwa' | 'coin' | 'token'

export interface WatchItem {
  id: string
  kind: WatchKind
  assetId: string
  label: string | null
  createdAt: string
}

/** A wallet the user linked in Privy. An Ethereum address also works on BNB Chain, Base and other EVM chains. */
export interface LinkedWallet {
  address: string
  chain: 'solana' | 'ethereum'
  /** e.g. "phantom", "metamask"; null when Privy doesn't say. */
  client: string | null
}

export interface AppUser {
  id: string
  privyDid: string
  walletAddress: string | null
  email: string | null
  createdAt: string
  lastSeenAt: string
}
