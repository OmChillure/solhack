import { useState } from 'react'
import { StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useOnchainToken, usePoolTrades, useTokenPools, useTopHolders } from '../../hooks/queries'
import { num, shortAddr, timeAgo, usdCompact, usdPrice } from '../../lib/format'
import { poolView } from './jsonapi'

/** Live Solana DEX view of one mint: price, liquidity, pools, trades, holders. */
export function SolanaTokenPanel({ address }: { address: string }) {
  const token = useOnchainToken(address)
  const pools = useTokenPools(address)
  const holders = useTopHolders(address)
  const [poolSel, setPoolSel] = useState<string | null>(null)

  const poolRows = (pools.data?.data ?? []).map((p) => poolView(p, pools.data?.included))
  const activePool = poolSel ?? poolRows[0]?.address ?? null
  const trades = usePoolTrades(activePool)
  const t = token.data?.data.attributes

  return (
    <div className="onchain">
      <div className="onchain__head">
        <span className="chip chip--sol">Solana</span>
        <code title={address}>{shortAddr(address, 6, 6)}</code>
        <a className="linkish" href={`https://solscan.io/token/${address}`} target="_blank" rel="noreferrer">
          Solscan ↗
        </a>
      </div>

      {token.isError ? (
        <ErrorNote error={token.error} what="On-chain token data" />
      ) : (
        <div className="tiles tiles--4">
          <StatTile label="DEX price" loading={token.isPending} value={usdPrice(t?.price_usd)} />
          <StatTile label="Liquidity" loading={token.isPending} value={usdCompact(t?.total_reserve_in_usd)} />
          <StatTile label="DEX volume 24h" loading={token.isPending} value={usdCompact(t?.volume_usd?.h24)} />
          <StatTile label="Market cap / FDV" loading={token.isPending} value={usdCompact(t?.market_cap_usd ?? t?.fdv_usd)} />
        </div>
      )}

      <h4>Pools</h4>
      {pools.isError ? (
        <ErrorNote error={pools.error} what="Pools" />
      ) : (
        <div className="tbl-wrap">
          <table className="tbl tbl--compact tbl--click">
            <thead>
              <tr>
                <th>Pool</th>
                <th>DEX</th>
                <th className="num">Price</th>
                <th className="num">Liquidity</th>
                <th className="num">Vol 24h</th>
                <th className="num">24h</th>
                <th className="num">Buys / Sells</th>
              </tr>
            </thead>
            <tbody>
              {pools.isPending && (
                <tr>
                  <td colSpan={7}>
                    <span className="skel" />
                  </td>
                </tr>
              )}
              {poolRows.slice(0, 8).map((p) => (
                <tr
                  key={p.id}
                  className={p.address === activePool ? 'is-selected' : ''}
                  onClick={() => setPoolSel(p.address)}
                  onKeyDown={(e) => e.key === 'Enter' && setPoolSel(p.address)}
                  tabIndex={0}
                >
                  <td>{p.name}</td>
                  <td className="muted">{p.dex}</td>
                  <td className="num">{usdPrice(p.price)}</td>
                  <td className="num">{usdCompact(p.liquidity)}</td>
                  <td className="num">{usdCompact(p.volume24h)}</td>
                  <td className="num">
                    <Change value={p.change24h} />
                  </td>
                  <td className="num muted">
                    {num(p.buys)} / {num(p.sells)}
                  </td>
                </tr>
              ))}
              {!pools.isPending && !poolRows.length && (
                <tr>
                  <td colSpan={7} className="empty">
                    No Solana pools found for this mint.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="two-col">
        <div>
          <h4>Recent trades {activePool && <span className="muted small">· refreshes every 30s</span>}</h4>
          {trades.isError ? (
            <ErrorNote error={trades.error} what="Trades" />
          ) : (
            <ul className="trades">
              {(trades.data?.data ?? []).slice(0, 12).map((tr) => (
                <li key={tr.id}>
                  <span className={`side side--${tr.attributes.kind}`}>{tr.attributes.kind === 'buy' ? 'Buy' : 'Sell'}</span>
                  <span className="num">{usdCompact(tr.attributes.volume_in_usd)}</span>
                  <a className="muted" href={`https://solscan.io/tx/${tr.attributes.tx_hash}`} target="_blank" rel="noreferrer">
                    {timeAgo(tr.attributes.block_timestamp)}
                  </a>
                </li>
              ))}
              {trades.isPending && activePool && <li className="muted">Loading…</li>}
              {trades.data && !trades.data.data.length && <li className="muted">No trades in the last 24h.</li>}
            </ul>
          )}
        </div>
        <div>
          <h4>Top holders</h4>
          {holders.isError ? (
            <ErrorNote error={holders.error} what="Holder data" />
          ) : (
            <ol className="holders">
              {(holders.data?.data.attributes.holders ?? []).map((h) => (
                <li key={h.address}>
                  <a href={h.explorer_url ?? `https://solscan.io/account/${h.address}`} target="_blank" rel="noreferrer">
                    {h.label ?? shortAddr(h.address)}
                  </a>
                  <span className="holders__bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, Number(h.percentage))}%` }} />
                  </span>
                  <span className="num">{Number(h.percentage).toFixed(2)}%</span>
                </li>
              ))}
              {holders.isPending && <li className="muted">Loading…</li>}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}
