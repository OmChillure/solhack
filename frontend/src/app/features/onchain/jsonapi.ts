import type { Included, Pool, Rel } from '../../types'

/** Resolve a JSON:API relationship against the `included` array. */
export function rel(included: Included[] | undefined, r: Rel | undefined) {
  if (!r?.data || !included) return undefined
  return included.find((i) => i.id === r.data!.id && i.type === r.data!.type)
}

/** "solana_XsDo…" → "XsDo…" (GeckoTerminal ids are network-prefixed). */
export const stripNetwork = (id: string | undefined) => (id ? id.slice(id.indexOf('_') + 1) : undefined)

export function poolView(p: Pool, included?: Included[]) {
  const a = p.attributes
  const base = rel(included, p.relationships.base_token)
  const quote = rel(included, p.relationships.quote_token)
  const dex = rel(included, p.relationships.dex)
  return {
    id: p.id,
    address: a.address,
    name: a.name,
    baseSymbol: base?.attributes.symbol ?? a.name.split('/')[0]?.trim(),
    baseAddress: base?.attributes.address ?? stripNetwork(p.relationships.base_token?.data?.id),
    baseImage: base?.attributes.image_url ?? null,
    quoteSymbol: quote?.attributes.symbol ?? a.name.split('/')[1]?.trim(),
    dex: dex?.attributes.name ?? stripNetwork(p.relationships.dex?.data?.id) ?? '—',
    network: stripNetwork(p.relationships.network?.data?.id) ?? 'solana',
    price: a.base_token_price_usd,
    liquidity: a.reserve_in_usd,
    volume24h: a.volume_usd?.h24,
    change24h: a.price_change_percentage?.h24,
    buys: a.transactions?.h24?.buys,
    sells: a.transactions?.h24?.sells,
  }
}
