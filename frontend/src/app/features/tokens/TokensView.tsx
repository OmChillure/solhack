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
import {
  asset,
  assetName,
  assetSub,
  colSpark,
  colStar,
  cx,
  emptyCell,
  num,
  panelFlush,
  srOnly,
  strong,
  tbl,
  tblWrap,
  thNum,
  toolbar,
} from '../../components/ui/styles'

/** Token-level view: every individual tokenized asset, grouped by issuer family. */
export function TokensView({ onOpen }: { onOpen: (coinId: string) => void }) {
  const [cat, setCat] = useState<string>(TOKEN_CATEGORIES[0].id)
  const q = useCategoryMarkets(cat)

  return (
    <section className={panelFlush} aria-label="Tokenized asset tokens">
      <div className={toolbar}>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Issuer family">
          {TOKEN_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={cat === c.id}
              className={cx(
                'h-8 py-0 px-[14px] rounded-[6px] border cursor-pointer text-[13px]',
                cat === c.id ? 'text-on-accent bg-accent border-accent' : 'border-hair bg-transparent text-fg-2 hover:text-fg',
              )}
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
        <div className={tblWrap}>
          <table className={tbl({ click: true })}>
            <thead>
              <tr>
                <th className={colStar}>
                  <span className={srOnly}>Watch</span>
                </th>
                <th>Token</th>
                <th className={thNum}>Price</th>
                <th className={thNum}>24h</th>
                <th className={thNum}>7d</th>
                <th className={thNum}>Market cap</th>
                <th className={thNum}>Volume 24h</th>
                <th className={colSpark}>Last 7 days</th>
              </tr>
            </thead>
            <tbody>
              {q.isPending ? (
                <SkeletonRows cols={8} rows={12} />
              ) : q.data.length === 0 ? (
                <tr>
                  <td colSpan={8} className={emptyCell}>
                    No tokens in this category.
                  </td>
                </tr>
              ) : (
                q.data.map((c: CoinMarket) => (
                  <tr key={c.id} tabIndex={0} onClick={() => onOpen(c.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(c.id)}>
                    <td className={colStar}>
                      <StarButton kind="coin" assetId={c.id} label={c.name} />
                    </td>
                    <td>
                      <div className={asset}>
                        <AssetIcon src={c.image} name={c.name} />
                        <div>
                          <div className={assetName}>{c.name}</div>
                          <div className={assetSub}>{c.symbol.toUpperCase()}</div>
                        </div>
                      </div>
                    </td>
                    <td className={cx(num, strong)}>{usdPrice(c.current_price)}</td>
                    <td className={num}>
                      <Change value={c.price_change_percentage_24h} />
                    </td>
                    <td className={num}>
                      <Change value={c.price_change_percentage_7d_in_currency} />
                    </td>
                    <td className={num}>{usdCompact(c.market_cap)}</td>
                    <td className={num}>{usdCompact(c.total_volume)}</td>
                    <td className={colSpark}>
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
