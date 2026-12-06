import { useMemo, type ReactNode } from 'react'
import { AssetIcon } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { useRwaMarkets } from '../../hooks/queries'
import { usdCompact, usdPrice } from '../../lib/format'
import type { RwaMarket } from '../../types'
import { cx, skel } from '../../components/ui/styles'

const md = (r: RwaMarket) => r.tokenized_market_data
const top = (rows: RwaMarket[], by: (r: RwaMarket) => number | null | undefined) =>
  rows
    .filter((r) => by(r) != null && Number.isFinite(by(r)))
    .sort((a, b) => by(b)! - by(a)!)
    .slice(0, 2)

/** Three cards at the top of the Assets tab, two rows each: biggest 24h gainers, most traded, largest. Same data as the asset table. */
export function Highlights({ onOpen }: { onOpen: (id: string) => void }) {
  const q = useRwaMarkets(undefined, 'market_cap_desc')
  const rows = useMemo(() => q.data?.pages[0] ?? [], [q.data])
  // ignore thinly traded tokens, whose 24h moves are mostly noise
  const traded = useMemo(() => rows.filter((r) => (md(r)?.total_volume ?? 0) >= 50_000), [rows])

  if (q.isError) return null
  const cards: { title: string; chip?: string; list: RwaMarket[]; right: (r: RwaMarket) => ReactNode }[] = [
    { title: 'Top gainers', chip: '24H', list: top(traded, (r) => md(r)?.price_change_percentage_24h), right: (r) => <Change value={md(r)?.price_change_percentage_24h} /> },
    { title: 'Most traded', chip: '24H', list: top(rows, (r) => md(r)?.total_volume), right: (r) => <>Vol {usdCompact(md(r)?.total_volume)}</> },
    { title: 'Largest', list: top(rows, (r) => md(r)?.market_cap), right: (r) => <>Cap {usdCompact(md(r)?.market_cap)}</> },
  ]

  return (
    <section className="grid grid-cols-3 gap-5 max-narrow:grid-cols-1" aria-label="Market highlights">
      {cards.map((c) => (
        <div key={c.title} className="min-w-0 rounded-[16px] border border-hair bg-surface pt-[18px] pb-2 px-3">
          <h3 className="flex items-center gap-2 px-3 mb-2 text-[16px] font-medium">
            {c.title}
            {c.chip && <span className="py-px px-[7px] rounded-full bg-surface-3 text-[11px] text-fg-2 font-medium">{c.chip}</span>}
          </h3>
          <ul className="m-0 p-0 list-none">
            {q.isPending
              ? [0, 1].map((i) => (
                  <li key={i} className="flex items-center gap-3 h-[64px] px-3">
                    <span className={cx(skel, 'w-8 h-8 rounded-full')} />
                    <span className={cx(skel, 'flex-1')} />
                  </li>
                ))
              : c.list.map((r) => (
                  <li key={r.id} className="border-b border-hair last:border-b-0">
                    <button
                      type="button"
                      className="flex items-center gap-3 w-full h-[64px] px-3 border-0 rounded-[10px] bg-transparent text-left cursor-pointer [font:inherit] text-inherit hover:bg-surface-2"
                      onClick={() => onOpen(r.id)}
                    >
                      <AssetIcon src={r.image} name={r.name} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium truncate">{r.name}</span>
                        <span className="block text-[12px] text-fg-3">{r.symbol.toUpperCase()}</span>
                      </span>
                      <span className="text-right">
                        <span className="block text-[15px] font-semibold tabular-nums">{usdPrice(md(r)?.current_price)}</span>
                        <span className="block text-[12px] text-fg-3 tabular-nums">{c.right(r)}</span>
                      </span>
                    </button>
                  </li>
                ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
