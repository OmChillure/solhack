import { useMemo, useState } from 'react'
import { Sparkline } from '../../components/charts/Sparkline'
import { AssetIcon, Segmented, SkeletonRows } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { StarButton } from '../../components/ui/StarButton'
import { useRwaMarkets, type RwaOrder } from '../../hooks/queries'
import { useConnect } from '../../hooks/useConnect'
import { TYPE_LABEL } from '../../lib/constants'
import { usdCompact, usdPrice } from '../../lib/format'
import type { AssetType, RwaMarket } from '../../types'
import {
  asset,
  assetName,
  assetSub,
  badge,
  btn,
  colRank,
  colSpark,
  colStar,
  cx,
  emptyCell,
  input,
  inputLocked,
  muted,
  num,
  panelFlush,
  srOnly,
  strong,
  tbl,
  tblFoot,
  tblWrap,
  thNum,
  toolbar,
} from '../../components/ui/styles'

type TypeFilter = 'all' | AssetType
type SortKey = 'rank' | 'price' | 'h1' | 'h24' | 'd7' | 'mcap' | 'vol'

const md = (r: RwaMarket) => r.tokenized_market_data
const SORTERS: Record<Exclude<SortKey, 'rank'>, (r: RwaMarket) => number | null | undefined> = {
  price: (r) => md(r)?.current_price,
  h1: (r) => md(r)?.price_change_percentage_1h_in_currency,
  h24: (r) => md(r)?.price_change_percentage_24h,
  d7: (r) => md(r)?.price_change_percentage_7d_in_currency,
  mcap: (r) => md(r)?.market_cap,
  vol: (r) => md(r)?.total_volume,
}

/** Every tokenized RWA, paged from the API; filter/sort the loaded rows locally. */
export function RwaTable({ onOpen }: { onOpen: (id: string) => void }) {
  const [type, setType] = useState<TypeFilter>('all')
  const [order, setOrder] = useState<RwaOrder>('market_cap_desc')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'rank', dir: 1 })
  // The list and its filters are public; search needs a connected wallet.
  const { authenticated, connect } = useConnect()
  const search = authenticated ? filter : ''

  const q = useRwaMarkets(type === 'all' ? undefined : type, order)
  const all = useMemo(() => q.data?.pages.flat() ?? [], [q.data])

  const rows = useMemo(() => {
    const f = search.trim().toLowerCase()
    const ranked = all.map((r, i) => ({ r, rank: i + 1 }))
    const filtered = f ? ranked.filter(({ r }) => r.name.toLowerCase().includes(f) || r.symbol.toLowerCase().includes(f)) : ranked
    if (sort.key === 'rank') return sort.dir === 1 ? filtered : [...filtered].reverse()
    const get = SORTERS[sort.key]
    return [...filtered].sort((a, b) => {
      const av = get(a.r)
      const bv = get(b.r)
      if (av == null) return 1 // nulls always last
      if (bv == null) return -1
      return (av - bv) * sort.dir
    })
  }, [all, search, sort])

  const th = (key: SortKey, label: string, cls = thNum) => (
    <th className={cls} aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        className="bg-transparent border-0 p-0 text-inherit [font:inherit] cursor-pointer hover:text-fg"
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((s.dir * -1) as 1 | -1) : key === 'rank' ? 1 : -1 }))}
      >
        {label}
        <span aria-hidden="true">{sort.key === key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}</span>
      </button>
    </th>
  )

  return (
    <section className={panelFlush} aria-label="Tokenized real-world assets">
      <div className={toolbar}>
        <Segmented<TypeFilter>
          label="Asset type"
          value={type}
          onChange={(v) => setType(v)}
          options={[
            { value: 'all', label: 'All' },
            { value: 'stock', label: 'Stocks' },
            { value: 'etf', label: 'ETFs' },
            { value: 'commodity', label: 'Commodities' },
          ]}
        />
        <Segmented<RwaOrder>
          label="Load order"
          value={order}
          onChange={setOrder}
          options={[
            { value: 'market_cap_desc', label: 'By market cap' },
            { value: 'volume_desc', label: 'By volume' },
          ]}
        />
        {authenticated ? (
          <input
            className={cx(input, 'ml-auto max-tablet:ml-0 max-tablet:w-full')}
            type="search"
            placeholder="Search assets…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Search assets by name or ticker"
          />
        ) : (
          <button type="button" className={cx(inputLocked, 'ml-auto max-tablet:ml-0 max-tablet:w-full')} onClick={connect}>
            Connect a wallet to search
          </button>
        )}
      </div>

      {q.isError ? (
        <ErrorNote error={q.error} what="Assets" onRetry={() => q.refetch()} />
      ) : (
        <div className={tblWrap}>
          <table className={tbl({ click: true })}>
            <thead>
              <tr>
                <th className={colStar}>
                  <span className={srOnly}>Watch</span>
                </th>
                {th('rank', '#', cx(thNum, colRank))}
                <th>Asset</th>
                {th('price', 'Price')}
                {th('h1', '1h')}
                {th('h24', '24h')}
                {th('d7', '7d')}
                {th('mcap', 'Market cap')}
                {th('vol', 'Volume 24h')}
                <th className={colSpark}>Last 7 days</th>
              </tr>
            </thead>
            <tbody>
              {q.isPending ? (
                <SkeletonRows cols={10} rows={12} />
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className={emptyCell}>
                    No assets match “{search}”.
                  </td>
                </tr>
              ) : (
                rows.map(({ r, rank }) => {
                  const m = md(r)
                  return (
                    <tr key={r.id} onClick={() => onOpen(r.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r.id)} tabIndex={0}>
                      <td className={colStar}>
                        <StarButton kind="rwa" assetId={r.id} label={r.name} />
                      </td>
                      <td className={cx(num, colRank, muted)}>{rank}</td>
                      <td>
                        <div className={asset}>
                          <AssetIcon src={r.image} name={r.name} />
                          <div>
                            <div className={assetName}>{r.name}</div>
                            <div className={assetSub}>
                              {r.symbol.toUpperCase()} <span className={badge(r.asset_type)}>{TYPE_LABEL[r.asset_type]}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className={cx(num, strong)}>{usdPrice(m?.current_price)}</td>
                      <td className={num}>
                        <Change value={m?.price_change_percentage_1h_in_currency} />
                      </td>
                      <td className={num}>
                        <Change value={m?.price_change_percentage_24h} />
                      </td>
                      <td className={num}>
                        <Change value={m?.price_change_percentage_7d_in_currency} />
                      </td>
                      <td className={num}>{usdCompact(m?.market_cap)}</td>
                      <td className={num}>{usdCompact(m?.total_volume)}</td>
                      <td className={colSpark}>
                        <Sparkline values={m?.sparkline_in_7d?.price} />
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className={tblFoot}>
        <span className={muted}>
          {all.length ? `${all.length} loaded${filter ? ` · ${rows.length} match` : ''}` : ''}
        </span>
        {q.hasNextPage && (
          <button type="button" className={btn('ghost')} onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage}>
            {q.isFetchingNextPage ? 'Loading…' : 'Load 250 more'}
          </button>
        )}
      </div>
    </section>
  )
}
