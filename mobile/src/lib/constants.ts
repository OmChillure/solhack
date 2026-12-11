import type { AssetType } from '../types'

export const TYPE_LABEL: Record<AssetType, string> = { stock: 'Stock', etf: 'ETF', commodity: 'Commodity' }

/** Chart range presets (CoinGecko `days`). */
export const RANGES = [
  { value: '1', label: '24H' },
  { value: '7', label: '7D' },
  { value: '30', label: '1M' },
  { value: '90', label: '3M' },
  { value: '365', label: '1Y' },
] as const
export type Range = (typeof RANGES)[number]['value']

