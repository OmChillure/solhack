import { useState } from 'react'
import { PriceChart } from '../../components/charts/PriceChart'
import { AssetIcon, CopyButton, Segmented, StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { BackButton } from '../../components/ui/BackButton'
import { StarButton } from '../../components/ui/StarButton'
import { useCoinChart, useCoinDetail } from '../../hooks/queries'
import { chainLabel, shortAddr, usdCompact, usdPrice } from '../../lib/format'
import { RANGES, type Range } from '../../lib/constants'
import { assetSub, bigPrice, chip, cx, detail, detailHead, detailPrice, detailSection, muted, sectionHead, skelBlock, tiles } from '../../components/ui/styles'

/** One token (e.g. tesla-xstock): price, contracts per chain, and Solana on-chain data. */
export function CoinDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [days, setDays] = useState<Range>('30')
  const coin = useCoinDetail(id)
  const chart = useCoinChart(id, days)

  if (coin.isError || coin.isPending)
    return (
      <article className={detail}>
        <header className={detailHead}>
          <BackButton onClick={onBack} />
        </header>
        {coin.isError ? (
          <ErrorNote error={coin.error} what="This token" onRetry={() => coin.refetch()} />
        ) : (
          <div className={skelBlock('tall')} />
        )}
      </article>
    )

  const c = coin.data
  const md = c.market_data
  const platforms = Object.entries(c.platforms ?? {}).filter(([k, v]) => k && v)
  const sol = c.platforms?.solana

  return (
    <article className={detail}>
      <header className={detailHead}>
        <AssetIcon src={c.image?.large} name={c.name} size={44} />
        <div>
          <h2>{c.name}</h2>
          <div className={assetSub}>{c.symbol.toUpperCase()}</div>
        </div>
        <StarButton kind="coin" assetId={c.id} label={c.name} />
        <BackButton onClick={onBack} />
      </header>

      <div className={detailPrice}>
        <span className={bigPrice}>{usdPrice(md?.current_price?.usd)}</span>
        <Change value={md?.price_change_percentage_24h} />
        <span className={muted}>24h</span>
      </div>

      <div className={cx(tiles, '[&_[data-tile-value]]:text-[17px]')}>
        <StatTile label="Market cap" value={usdCompact(md?.market_cap?.usd)} />
        <StatTile label="Volume 24h" value={usdCompact(md?.total_volume?.usd)} />
        <StatTile label="24h range" value={`${usdPrice(md?.low_24h?.usd)} – ${usdPrice(md?.high_24h?.usd)}`} />
        <StatTile label="Chains" value={String(platforms.length)} sub={sol ? 'incl. Solana' : undefined} />
      </div>

      <section className={detailSection}>
        <div className={sectionHead}>
          <h3>Price</h3>
          <Segmented<Range> variant="tabs" label="Chart range" value={days} onChange={setDays} options={RANGES.map((r) => ({ ...r }))} />
        </div>
        {chart.isError ? (
          <ErrorNote error={chart.error} what="Price history" onRetry={() => chart.refetch()} />
        ) : chart.isPending ? (
          <div className={skelBlock()} />
        ) : (
          <PriceChart series={chart.data.prices} label={`${c.name} price (USD)`} />
        )}
      </section>

      {platforms.length > 0 && (
        <section className={detailSection}>
          <h3>Contracts</h3>
          <ul className="grid gap-2 m-0 p-0 list-none">
            {platforms.map(([chain, addr]) => (
              <li key={chain} className="flex flex-wrap items-center gap-[10px]">
                <span className={chip(chain === 'solana')}>{chainLabel(chain)}</span>
                <code title={addr}>{shortAddr(addr, 6, 6)}</code>
                <CopyButton text={addr} />
              </li>
            ))}
          </ul>
        </section>
      )}

    </article>
  )
}
