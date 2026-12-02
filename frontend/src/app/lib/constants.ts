import type { AssetType } from '../types'

export const TYPE_LABEL: Record<AssetType, string> = { stock: 'Stock', etf: 'ETF', commodity: 'Commodity' }

/** Chart range presets (CoinGecko `days`). */
export const RANGES = [
  { value: '1', label: '1D' },
  { value: '7', label: '7D' },
  { value: '30', label: '1M' },
  { value: '90', label: '3M' },
  { value: '365', label: '1Y' },
] as const
export type Range = (typeof RANGES)[number]['value']

/** Issuer / product families on CoinGecko (category ids). Each token is a tradeable asset. */
export const TOKEN_CATEGORIES = [
  { id: 'xstocks-ecosystem', label: 'xStocks', note: 'Backed · Solana-native' },
  { id: 'ondo-tokenized-assets', label: 'Ondo Global Markets', note: 'Ondo Finance' },
  { id: 'bstocks-ecosystem', label: 'bStocks', note: 'BNB Chain' },
  { id: 'tokenized-stock', label: 'All tokenized stocks', note: 'Every issuer' },
  { id: 'tokenized-exchange-traded-funds-etfs', label: 'Tokenized ETFs', note: '' },
  { id: 'tokenized-pre-ipo-stocks', label: 'Pre-IPO', note: 'Private companies' },
  { id: 'tokenized-gold', label: 'Tokenized gold', note: 'PAXG, XAUT…' },
  { id: 'robinhood-chain-stocks-ecosystem', label: 'Robinhood Chain', note: '' },
] as const
