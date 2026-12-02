import { useState } from 'react'
import { PriceChart } from '../../components/charts/PriceChart'
import { AssetIcon, CopyButton, Segmented, StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { StarButton } from '../../components/ui/StarButton'
import { useCoinChart, useCoinDetail } from '../../hooks/queries'
import { chainLabel, shortAddr, usdCompact, usdPrice } from '../../lib/format'
import { SolanaTokenPanel } from '../onchain/SolanaTokenPanel'
import { RANGES, type Range } from '../../lib/constants'

/** One token (e.g. tesla-xstock): price, contracts per chain, and Solana on-chain data. */
export function CoinDetail({ id }: { id: string }) {
  const [days, setDays] = useState<Range>('30')
  const coin = useCoinDetail(id)
  const chart = useCoinChart(id, days)

  if (coin.isError) return <ErrorNote error={coin.error} what="This token" onRetry={() => coin.refetch()} />
  if (coin.isPending) return <div className="skel-block skel-block--tall" />

  const c = coin.data
  const md = c.market_data
  const platforms = Object.entries(c.platforms ?? {}).filter(([k, v]) => k && v)
  const sol = c.platforms?.solana

  return (
    <article className="detail">
      <header className="detail__head">
        <AssetIcon src={c.image?.large} name={c.name} size={44} />
        <div>
          <h2>{c.name}</h2>
          <div className="asset__sub">{c.symbol.toUpperCase()}</div>
        </div>
        <StarButton kind="coin" assetId={c.id} label={c.name} />
      </header>

      <div className="detail__price">
        <span className="big">{usdPrice(md?.current_price?.usd)}</span>
        <Change value={md?.price_change_percentage_24h} />
        <span className="muted">24h</span>
      </div>

      <div className="tiles tiles--4">
        <StatTile label="Market cap" value={usdCompact(md?.market_cap?.usd)} />
        <StatTile label="Volume 24h" value={usdCompact(md?.total_volume?.usd)} />
        <StatTile label="24h range" value={`${usdPrice(md?.low_24h?.usd)} – ${usdPrice(md?.high_24h?.usd)}`} />
        <StatTile label="Chains" value={String(platforms.length)} sub={sol ? 'incl. Solana' : undefined} />
      </div>

      <section className="detail__section">
        <div className="section-head">
          <h3>Price</h3>
          <Segmented<Range> label="Chart range" value={days} onChange={setDays} options={RANGES.map((r) => ({ ...r }))} />
        </div>
        {chart.isError ? (
          <ErrorNote error={chart.error} what="Price history" onRetry={() => chart.refetch()} />
        ) : chart.isPending ? (
          <div className="skel-block" />
        ) : (
          <PriceChart series={chart.data.prices} label={`${c.name} price (USD)`} />
        )}
      </section>

      {platforms.length > 0 && (
        <section className="detail__section">
          <h3>Contracts</h3>
          <ul className="contracts">
            {platforms.map(([chain, addr]) => (
              <li key={chain}>
                <span className={`chip${chain === 'solana' ? ' chip--sol' : ''}`}>{chainLabel(chain)}</span>
                <code title={addr}>{shortAddr(addr, 6, 6)}</code>
                <CopyButton text={addr} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {sol && (
        <section className="detail__section">
          <h3>On Solana</h3>
          <SolanaTokenPanel address={sol} />
        </section>
      )}
    </article>
  )
}
