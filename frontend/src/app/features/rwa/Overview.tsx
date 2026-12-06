import { StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useRwaCategories } from '../../hooks/queries'
import { usdCompact } from '../../lib/format'
import type { Category } from '../../types'
import { tiles } from '../../components/ui/styles'

const find = (cats: Category[] | undefined, id: string) => cats?.find((c) => c.id === id)

/** Headline numbers above the asset table. */
export function Overview() {
  const cats = useRwaCategories()

  const rwa = find(cats.data, 'real-world-assets-rwa')
  const stocks = find(cats.data, 'tokenized-stock')
  const xstocks = find(cats.data, 'xstocks-ecosystem')
  const gold = find(cats.data, 'tokenized-gold')

  if (cats.isError) return <ErrorNote error={cats.error} what="Market overview" onRetry={() => cats.refetch()} />

  return (
    <section className={tiles} aria-label="Market overview">
      <StatTile
        label="RWA sector market cap"
        loading={cats.isPending}
        value={usdCompact(rwa?.market_cap)}
        sub={<Change value={rwa?.market_cap_change_24h} />}
      />
      <StatTile
        label="Tokenized stocks"
        loading={cats.isPending}
        value={usdCompact(stocks?.market_cap)}
        sub={<>Vol {usdCompact(stocks?.volume_24h)}</>}
      />
      <StatTile
        label="xStocks (Solana-native)"
        loading={cats.isPending}
        value={usdCompact(xstocks?.market_cap)}
        sub={<Change value={xstocks?.market_cap_change_24h} />}
      />
      <StatTile
        label="Tokenized gold"
        loading={cats.isPending}
        value={usdCompact(gold?.market_cap)}
        sub={<Change value={gold?.market_cap_change_24h} />}
      />
    </section>
  )
}
