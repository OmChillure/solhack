const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })

const toNum = (n: number | string | null | undefined) => (typeof n === 'string' ? Number(n) : n)

/** $1.23B / $45.6M / $812K — for market caps, volumes, liquidity. */
export function usdCompact(n: number | string | null | undefined) {
  const v = toNum(n)
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  return `$${compact.format(v)}`
}

/** Price with precision that adapts to magnitude ($4,213.50 · $1.0002 · $0.00004213). */
export function usdPrice(n: number | string | null | undefined) {
  const v = toNum(n)
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  const abs = Math.abs(v)
  const digits = abs >= 1 ? 2 : abs >= 0.01 ? 4 : 8
  return v.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function pct(n: number | string | null | undefined, digits = 2) {
  const v = toNum(n)
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}%`
}

export const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-US'))

export const shortAddr = (a: string, head = 4, tail = 4) =>
  a.length <= head + tail + 1 ? a : `${a.slice(0, head)}…${a.slice(-tail)}`

export function timeAgo(iso: string | number) {
  const t = typeof iso === 'number' ? iso : Date.parse(iso)
  const s = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return `${Math.round(s / 86400)}d ago`
}

const CHAIN_LABEL: Record<string, string> = {
  solana: 'Solana',
  ethereum: 'Ethereum',
  'binance-smart-chain': 'BNB Chain',
  'arbitrum-one': 'Arbitrum',
  mantle: 'Mantle',
  'the-open-network': 'TON',
  hyperevm: 'HyperEVM',
  robinhood: 'Robinhood',
  base: 'Base',
  'polygon-pos': 'Polygon',
  avalanche: 'Avalanche',
  'optimistic-ethereum': 'Optimism',
}
export const chainLabel = (id: string) => CHAIN_LABEL[id] ?? id.replace(/-/g, ' ')
