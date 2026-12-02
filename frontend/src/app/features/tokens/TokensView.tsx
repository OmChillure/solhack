import { useState } from 'react'
import { Sparkline } from '../../components/charts/Sparkline'
import { AssetIcon, SkeletonRows } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { StarButton } from '../../components/ui/StarButton'
import { useCategoryMarkets } from '../../hooks/queries'
import { TOKEN_CATEGORIES } from '../../lib/constants'
import { usdCompact, usdPrice } from '../../lib/format'
import type { CoinMarket } from '../../types'

/** Token-level view: every individual tokenized asset, grouped by issuer family. */
export function TokensView({ onOpen }: { onOpen: (coinId: string) => void }) {
  const [cat, setCat] = useState<string>(TOKEN_CATEGORIES[0].id)
  const q = useCategoryMarkets(cat)

  return (
    <section className="panel panel--flush" aria-label="Tokenized asset tokens">
      <div className="toolbar toolbar--wrap">
        <div className="pills" role="tablist" aria-label="Issuer family">
          {TOKEN_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={cat === c.id}
              className={`pill${cat === c.id ? ' is-on' : ''}`}
              onClick={() => setCat(c.id)}
              title={c.note}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      {q.isError ? (
        <ErrorNote error={q.error} what="Tokens" onRetry={() => q.refetch()} />
      ) : (
        <div className="tbl-wrap">
          <table className="tbl tbl--click">
            <thead>
              <tr>
                <th className="col-star">
                  <span className="sr-only">Watch</span>
                </th>
                <th>Token</th>
                <th className="num">Price</th>
                <th className="num">24h</th>
                <th className="num">7d</th>
                <th className="num">Market cap</th>
                <th className="num">Volume 24h</th>
                <th className="col-spark">Last 7 days</th>
              </tr>
            </thead>
            <tbody>
              {q.isPending ? (
                <SkeletonRows cols={8} rows={12} />
              ) : q.data.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty">
                    No tokens in this category.
                  </td>
                </tr>
              ) : (
                q.data.map((c: CoinMarket) => (
                  <tr key={c.id} tabIndex={0} onClick={() => onOpen(c.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(c.id)}>
                    <td className="col-star">
                      <StarButton kind="coin" assetId={c.id} label={c.name} />
                    </td>
                    <td>
                      <div className="asset">
                        <AssetIcon src={c.image} name={c.name} />
                        <div>
                          <div className="asset__name">{c.name}</div>
                          <div className="asset__sub">{c.symbol.toUpperCase()}</div>
                        </div>
                      </div>
                    </td>
                    <td className="num strong">{usdPrice(c.current_price)}</td>
                    <td className="num">
                      <Change value={c.price_change_percentage_24h} />
                    </td>
                    <td className="num">
                      <Change value={c.price_change_percentage_7d_in_currency} />
                    </td>
                    <td className="num">{usdCompact(c.market_cap)}</td>
                    <td className="num">{usdCompact(c.total_volume)}</td>
                    <td className="col-spark">
                      <Sparkline values={c.sparkline_in_7d?.price} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
