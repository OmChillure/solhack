import { Sparkline } from '../../components/charts/Sparkline'
import { AssetIcon } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { StarButton } from '../../components/ui/StarButton'
import { useCoinsByIds, useRwaByIds, useWatchlist } from '../../hooks/queries'
import { useConnect } from '../../hooks/useConnect'
import { usdCompact, usdPrice } from '../../lib/format'
import {
  asset,
  assetName,
  assetSub,
  badge,
  colSpark,
  colStar,
  cx,
  muted,
  num,
  panelFlush,
  skel,
  small,
  srOnly,
  strong,
  tbl,
  tblWrap,
  thNum,
  toolbar,
} from '../../components/ui/styles'

/** Starred assets with live prices: stored per wallet in Supabase, or in this browser when signed out. */
export function WatchlistView({ onOpenRwa, onOpenCoin }: { onOpenRwa: (id: string) => void; onOpenCoin: (id: string) => void }) {
  const { authenticated } = useConnect()
  const wl = useWatchlist()
  const rwaIds = (wl.data?.items ?? []).filter((i) => i.kind === 'rwa').map((i) => i.assetId).sort()
  const coinIds = (wl.data?.items ?? []).filter((i) => i.kind === 'coin').map((i) => i.assetId).sort()
  const rwas = useRwaByIds(rwaIds)
  const coins = useCoinsByIds(coinIds)

  if (wl.isError) return <ErrorNote error={wl.error} what="Your watchlist" onRetry={() => wl.refetch()} />

  const rows = [
    ...(rwas.data ?? []).map((r) => ({
      key: `rwa:${r.id}`,
      kind: 'rwa' as const,
      id: r.id,
      name: r.name,
      symbol: r.symbol,
      image: r.image,
      price: r.tokenized_market_data?.current_price,
      ch24: r.tokenized_market_data?.price_change_percentage_24h,
      ch7: r.tokenized_market_data?.price_change_percentage_7d_in_currency,
      mcap: r.tokenized_market_data?.market_cap,
      spark: r.tokenized_market_data?.sparkline_in_7d?.price,
    })),
    ...(coins.data ?? []).map((c) => ({
      key: `coin:${c.id}`,
      kind: 'coin' as const,
      id: c.id,
      name: c.name,
      symbol: c.symbol,
      image: c.image,
      price: c.current_price,
      ch24: c.price_change_percentage_24h,
      ch7: c.price_change_percentage_7d_in_currency,
      mcap: c.market_cap,
      spark: c.sparkline_in_7d?.price,
    })),
  ]
  const loading = wl.isPending || (rwaIds.length > 0 && rwas.isPending) || (coinIds.length > 0 && coins.isPending)

  return (
    <section className={panelFlush} aria-label="Watchlist">
      <div className={toolbar}>
        <div>
          <h2 className="text-[15px] font-semibold">Watchlist</h2>
          <p className={cx(muted, small)}>
            {authenticated
              ? 'Saved to your wallet’s account. Star any asset to add it.'
              : 'Saved in this browser. Connect a wallet to keep it on every device.'}
          </p>
        </div>
      </div>
      {rwas.isError && <ErrorNote error={rwas.error} what="Saved assets" />}
      {coins.isError && <ErrorNote error={coins.error} what="Saved tokens" />}
      {!loading && rows.length === 0 ? (
        <div className="py-12 px-5 text-center grid gap-[6px]">
          <p>Nothing here yet.</p>
          <p className={muted}>Use the ☆ next to any asset or token to track it here.</p>
        </div>
      ) : (
        <div className={tblWrap}>
          <table className={tbl({ click: true })}>
            <thead>
              <tr>
                <th className={colStar}>
                  <span className={srOnly}>Watch</span>
                </th>
                <th>Asset</th>
                <th className={thNum}>Price</th>
                <th className={thNum}>24h</th>
                <th className={thNum}>7d</th>
                <th className={thNum}>Market cap</th>
                <th className={colSpark}>Last 7 days</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7}>
                    <span className={skel} />
                  </td>
                </tr>
              )}
              {rows.map((r) => {
                const open = () => (r.kind === 'rwa' ? onOpenRwa(r.id) : onOpenCoin(r.id))
                return (
                  <tr key={r.key} tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
                    <td className={colStar}>
                      <StarButton kind={r.kind} assetId={r.id} label={r.name} />
                    </td>
                    <td>
                      <div className={asset}>
                        <AssetIcon src={r.image} name={r.name} />
                        <div>
                          <div className={assetName}>{r.name}</div>
                          <div className={assetSub}>
                            {r.symbol.toUpperCase()} <span className={badge()}>{r.kind === 'rwa' ? 'Asset' : 'Token'}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={cx(num, strong)}>{usdPrice(r.price)}</td>
                    <td className={num}>
                      <Change value={r.ch24} />
                    </td>
                    <td className={num}>
                      <Change value={r.ch7} />
                    </td>
                    <td className={num}>{usdCompact(r.mcap)}</td>
                    <td className={colSpark}>
                      <Sparkline values={r.spark} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
