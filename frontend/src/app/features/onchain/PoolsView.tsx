import { useState } from 'react'
import { AssetIcon, Segmented, SkeletonRows } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useRwaPools } from '../../hooks/queries'
import { num, usdCompact, usdPrice } from '../../lib/format'
import { poolView } from './jsonapi'

type Sort = 'h24_volume_usd_desc' | 'reserve_in_usd_desc' | 'h24_tx_count_desc' | 'h24_trending'

/** Solana DEX pools trading tokenized stocks (CoinGecko megafilter, rwa_stock preset). */
export function PoolsView({ onOpenToken }: { onOpenToken: (mint: string, label: string) => void }) {
  const [sort, setSort] = useState<Sort>('h24_volume_usd_desc')
  const q = useRwaPools(sort)
  const rows = (q.data?.data ?? []).map((p) => poolView(p, q.data?.included))

  return (
    <section className="panel panel--flush" aria-label="Tokenized-stock pools on Solana">
      <div className="toolbar">
        <div>
          <h2 className="toolbar__title">Tokenized-stock pools on Solana</h2>
          <p className="muted small">Live DEX liquidity for xStocks and other tokenized equities.</p>
        </div>
        <Segmented<Sort>
          label="Sort pools"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'h24_volume_usd_desc', label: 'Volume' },
            { value: 'reserve_in_usd_desc', label: 'Liquidity' },
            { value: 'h24_tx_count_desc', label: 'Trades' },
            { value: 'h24_trending', label: 'Trending' },
          ]}
        />
      </div>
      {q.isError ? (
        <ErrorNote error={q.error} what="Tokenized-stock pools" onRetry={() => q.refetch()} />
      ) : (
        <div className="tbl-wrap">
          <table className="tbl tbl--click">
            <thead>
              <tr>
                <th>Pool</th>
                <th>DEX</th>
                <th className="num">Price</th>
                <th className="num">24h</th>
                <th className="num">Liquidity</th>
                <th className="num">Volume 24h</th>
                <th className="num">Buys / Sells</th>
              </tr>
            </thead>
            <tbody>
              {q.isPending ? (
                <SkeletonRows cols={7} rows={10} />
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty">
                    No pools found.
                  </td>
                </tr>
              ) : (
                rows.map((p) => (
                  <tr
                    key={p.id}
                    tabIndex={0}
                    onClick={() => p.baseAddress && onOpenToken(p.baseAddress, p.baseSymbol ?? p.name)}
                    onKeyDown={(e) => e.key === 'Enter' && p.baseAddress && onOpenToken(p.baseAddress, p.baseSymbol ?? p.name)}
                  >
                    <td>
                      <div className="asset">
                        <AssetIcon src={p.baseImage} name={p.baseSymbol ?? p.name} />
                        <div>
                          <div className="asset__name">{p.name}</div>
                          <div className="asset__sub">{p.network}</div>
                        </div>
                      </div>
                    </td>
                    <td className="muted">{p.dex}</td>
                    <td className="num strong">{usdPrice(p.price)}</td>
                    <td className="num">
                      <Change value={p.change24h} />
                    </td>
                    <td className="num">{usdCompact(p.liquidity)}</td>
                    <td className="num">{usdCompact(p.volume24h)}</td>
                    <td className="num muted">
                      {num(p.buys)} / {num(p.sells)}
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
