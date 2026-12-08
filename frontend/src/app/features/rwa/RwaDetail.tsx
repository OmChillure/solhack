import { useMemo, useState, type ReactNode } from 'react'
import { PriceChart } from '../../components/charts/PriceChart'
import { AssetIcon, Segmented, StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { BackButton } from '../../components/ui/BackButton'
import { StarButton } from '../../components/ui/StarButton'
import { useCoinChart, useRwaDetail, useTokenPrices } from '../../hooks/queries'
import { RANGES, TYPE_LABEL, type Range } from '../../lib/constants'
import { usdCompact, usdPrice } from '../../lib/format'
import type { RwaDetail as RwaDetailT } from '../../types'
import { TokenInsights } from './TokenInsights'
import { TradePanel } from './TradePanel'
import {
  assetSub,
  badge,
  bigPrice,
  CARET,
  cx,
  detail as detailPage,
  detailHead,
  detailPrice,
  detailSection,
  muted,
  note,
  panel,
  sectionHead,
  select,
  skelBlock,
  tiles,
} from '../../components/ui/styles'

type Mode = 'trade' | 'data'

export function RwaDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [mode, setMode] = useState<Mode>('trade')
  const [picked, setPicked] = useState<string | null>(null)
  const detail = useRwaDetail(id)
  // Only Solana versions (xStocks and the like) are shown anywhere on this page.
  const solanaOnly = useMemo(
    () => detail.data && { ...detail.data, tokens: (detail.data.tokens ?? []).filter((t) => t.platforms?.solana) },
    [detail.data],
  )

  // The chart and the Data view are about one tokenized version, most traded first; the pick is shared.
  const tokens = useMemo(() => solanaOnly?.tokens ?? [], [solanaOnly])
  const prices = useTokenPrices(
    tokens.map((t) => t.id).slice(0, 100),
    'usd',
  )
  const ranked = useMemo(() => {
    const volume = new Map((prices.data ?? []).map((m) => [m.id, m.total_volume ?? 0]))
    return [...tokens].sort((a, b) => (volume.get(b.id) ?? 0) - (volume.get(a.id) ?? 0))
  }, [tokens, prices.data])
  const tokenId = picked ?? (prices.isPending ? null : (ranked[0]?.id ?? null))

  if (detail.isError || detail.isPending || !solanaOnly)
    return (
      <article className={detailPage}>
        <header className={detailHead}>
          <BackButton onClick={onBack} />
        </header>
        {detail.isError ? (
          <ErrorNote error={detail.error} what="This asset" onRetry={() => detail.refetch()} />
        ) : (
          <div className={skelBlock('tall')} />
        )}
      </article>
    )

  const d: RwaDetailT = solanaOnly
  const m = d.tokenized_market_data

  const picker = (
    <select className={cx(select, 'w-auto max-w-[320px]')} style={CARET} value={tokenId ?? ''} onChange={(e) => setPicked(e.target.value)} aria-label="Tokenized version">
      {ranked.map((t) => (
        <option key={t.id} value={t.id}>
          {t.issuer_details?.name ?? t.name} · {t.symbol.toUpperCase()}
        </option>
      ))}
    </select>
  )
  const tokenName = ranked.find((t) => t.id === tokenId)

  return (
    <article className={detailPage}>
      <header className={detailHead}>
        <AssetIcon src={d.image?.large} name={d.name} size={44} />
        <div>
          <h2>{d.name}</h2>
          <div className={assetSub}>
            {d.symbol.toUpperCase()} <span className={badge(d.asset_type)}>{TYPE_LABEL[d.asset_type]}</span>
          </div>
        </div>
        <StarButton kind="rwa" assetId={d.id} label={d.name} />
        <BackButton onClick={onBack} />
      </header>

      <div className={detailPrice}>
        <span className={bigPrice}>{usdPrice(m?.current_price)}</span>
        <Change value={m?.price_change_percentage_24h} />
        <span className={muted}>24h</span>
      </div>

      {!tokens.length ? (
        <div data-note className={note()}>No Solana version of {d.name} yet.</div>
      ) : tokenId ? (
        <TokenChart tokenId={tokenId} label={`${tokenName?.symbol.toUpperCase() ?? d.name} price (USD)`} picker={picker} />
      ) : (
        <div className={skelBlock('tall')} />
      )}

      <Segmented<Mode>
        label="View"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'trade', label: 'Trade' },
          { value: 'data', label: 'Data' },
        ]}
      />

      {mode === 'trade' && <TradePanel detail={d} />}

      {mode === 'data' && (
        <>
          <div className={cx(tiles, '[&_[data-tile-value]]:text-[17px]')}>
            <StatTile label="Tokenized market cap" value={usdCompact(m?.market_cap)} sub={<Change value={m?.market_cap_change_percentage_24h} />} />
            <StatTile label="Volume 24h" value={usdCompact(m?.total_volume)} />
            <StatTile label="24h range" value={`${usdPrice(m?.low_24h)} – ${usdPrice(m?.high_24h)}`} />
            <StatTile label="Versions on Solana" value={String(tokens.length)} />
          </div>
          {tokenId && (
            <section className={detailSection}>
              <div className={sectionHead}>{picker}</div>
              <TokenInsights tokenId={tokenId} />
            </section>
          )}
        </>
      )}
    </article>
  )
}

/** One tokenized version's price over time, from CoinGecko. */
function TokenChart({ tokenId, label, picker }: { tokenId: string; label: string; picker: ReactNode }) {
  const [days, setDays] = useState<Range>('30')
  const chart = useCoinChart(tokenId, days)

  return (
    <section className={cx(panel, detailSection)} aria-label="Price chart">
      <div className={sectionHead}>
        {picker}
        <Segmented<Range> variant="tabs" label="Chart range" value={days} onChange={setDays} options={RANGES.map((r) => ({ ...r }))} />
      </div>
      {chart.isError ? (
        <ErrorNote error={chart.error} what="Price history" onRetry={() => chart.refetch()} />
      ) : chart.isPending ? (
        <div className={skelBlock()} />
      ) : (
        <>
          <PriceChart series={chart.data.prices} label={label} />
          <p className="m-0 text-[12px] text-fg-3">Source: CoinGecko API</p>
        </>
      )}
    </section>
  )
}
