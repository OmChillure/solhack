import { useState } from 'react'
import { PriceChart } from '../../components/charts/PriceChart'
import { AssetIcon, CopyButton, Segmented, StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { StarButton } from '../../components/ui/StarButton'
import { useRwaChart, useRwaDetail, useRwaTickers } from '../../hooks/queries'
import { RANGES, TYPE_LABEL, type Range } from '../../lib/constants'
import { chainLabel, pct, shortAddr, usdCompact, usdPrice } from '../../lib/format'
import { SolanaTokenPanel } from '../onchain/SolanaTokenPanel'

/** Everything about one real-world asset: price, every tokenized version, venues, on-chain. */
export function RwaDetail({ id }: { id: string }) {
  const [days, setDays] = useState<Range>('30')
  const [mint, setMint] = useState<string | null>(null)
  const detail = useRwaDetail(id)
  const chart = useRwaChart(id, days)
  const tickers = useRwaTickers(id)

  if (detail.isError) return <ErrorNote error={detail.error} what="This asset" onRetry={() => detail.refetch()} />
  if (detail.isPending) return <div className="skel-block skel-block--tall" />

  const d = detail.data
  const m = d.tokenized_market_data
  const tokens = [...(d.tokens ?? [])].sort((a, b) => Number(!!b.platforms?.solana) - Number(!!a.platforms?.solana))

  return (
    <article className="detail">
      <header className="detail__head">
        <AssetIcon src={d.image?.large} name={d.name} size={44} />
        <div>
          <h2>{d.name}</h2>
          <div className="asset__sub">
            {d.symbol.toUpperCase()} <span className={`badge badge--${d.asset_type}`}>{TYPE_LABEL[d.asset_type]}</span>
          </div>
        </div>
        <StarButton kind="rwa" assetId={d.id} label={d.name} />
      </header>

      <div className="detail__price">
        <span className="big">{usdPrice(m?.current_price)}</span>
        <Change value={m?.price_change_percentage_24h} />
        <span className="muted">24h</span>
      </div>

      <div className="tiles tiles--4">
        <StatTile label="Tokenized market cap" value={usdCompact(m?.market_cap)} sub={<Change value={m?.market_cap_change_percentage_24h} />} />
        <StatTile label="Volume 24h" value={usdCompact(m?.total_volume)} />
        <StatTile label="24h range" value={`${usdPrice(m?.low_24h)} – ${usdPrice(m?.high_24h)}`} />
        <StatTile label="Tokenized versions" value={String(d.tokens?.length ?? 0)} sub={`${tokens.filter((t) => t.platforms?.solana).length} on Solana`} />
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
          <>
            <PriceChart series={chart.data.prices} label={`${d.name} tokenized price (USD)`} />
            {chart.data.source?.kind === 'token' && (
              <p className="muted small">
                Showing {chart.data.source.name ?? chart.data.source.id}. The aggregate RWA chart needs a paid CoinGecko plan.
              </p>
            )}
          </>
        )}
      </section>

      <section className="detail__section">
        <h3>Tokenized versions</h3>
        <div className="tbl-wrap">
          <table className="tbl tbl--compact">
            <thead>
              <tr>
                <th>Token</th>
                <th>Issuer</th>
                <th>Chains</th>
                <th>Solana mint</th>
              </tr>
            </thead>
            <tbody>
              {tokens.map((t) => {
                const sol = t.platforms?.solana
                return (
                  <tr key={t.id} className={sol && mint === sol ? 'is-selected' : ''}>
                    <td>
                      <div className="asset__name">{t.name}</div>
                      <div className="asset__sub">{t.symbol.toUpperCase()}</div>
                    </td>
                    <td>{t.issuer_details?.name ?? '—'}</td>
                    <td>
                      <div className="chips">
                        {Object.keys(t.platforms ?? {}).map((c) => (
                          <span key={c} className={`chip${c === 'solana' ? ' chip--sol' : ''}`}>
                            {chainLabel(c)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      {sol ? (
                        <div className="mint">
                          <code title={sol}>{shortAddr(sol, 5, 5)}</code>
                          <CopyButton text={sol} />
                          <button type="button" className="mini-btn mini-btn--accent" onClick={() => setMint(mint === sol ? null : sol)} aria-expanded={mint === sol}>
                            {mint === sol ? 'Hide' : 'On-chain'}
                          </button>
                        </div>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
              {!tokens.length && (
                <tr>
                  <td colSpan={4} className="empty">
                    No tokenized versions listed.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {mint && <SolanaTokenPanel address={mint} />}
      </section>

      <section className="detail__section">
        <h3>Where it trades</h3>
        {tickers.isError ? (
          <ErrorNote error={tickers.error} what="Venue liquidity" />
        ) : tickers.isPending ? (
          <div className="skel-block skel-block--sm" />
        ) : (
          <div className="tbl-wrap">
            <table className="tbl tbl--compact">
              <thead>
                <tr>
                  <th>Venue</th>
                  <th>Pair</th>
                  <th className="num">Price</th>
                  <th className="num">Spread</th>
                  <th className="num">Volume 24h</th>
                  <th className="num">Depth ±2%</th>
                </tr>
              </thead>
              <tbody>
                {tickers.data.tickers.slice(0, 15).map((t, i) => (
                  <tr key={`${t.market.identifier}-${t.base}-${t.target}-${i}`}>
                    <td>
                      {t.trade_url ? (
                        <a href={t.trade_url} target="_blank" rel="noreferrer">
                          {t.market.name}
                        </a>
                      ) : (
                        t.market.name
                      )}
                    </td>
                    <td className="muted">
                      {t.base}/{t.target}
                    </td>
                    <td className="num">{usdPrice(t.converted_last?.usd)}</td>
                    <td className="num">{t.bid_ask_spread_percentage == null ? '—' : pct(t.bid_ask_spread_percentage).replace('+', '')}</td>
                    <td className="num">{usdCompact(t.converted_volume?.usd)}</td>
                    <td className="num muted">
                      {t.cost_to_move_up_usd != null ? `${usdCompact(t.cost_to_move_down_usd)} / ${usdCompact(t.cost_to_move_up_usd)}` : '—'}
                    </td>
                  </tr>
                ))}
                {!tickers.data.tickers.length && (
                  <tr>
                    <td colSpan={6} className="empty">
                      No venues reported.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </article>
  )
}
