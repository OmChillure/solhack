import { useState, type ReactNode } from 'react'
import { CandleChart } from '../../components/charts/CandleChart'
import { AssetIcon, Segmented, StatTile } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { BackButton } from '../../components/ui/BackButton'
import { StarButton } from '../../components/ui/StarButton'
import { useCoinOhlcv, useRwaDetail, useTokenPrices, type Timeframe } from '../../hooks/queries'
import { TYPE_LABEL } from '../../lib/constants'
import { chainLabel, usdCompact, usdPrice } from '../../lib/format'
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
  sectionHead,
  select,
  skelBlock,
  small,
  tiles,
} from '../../components/ui/styles'

type Mode = 'trade' | 'data' | 'charts'

export function RwaDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [mode, setMode] = useState<Mode>('trade')
  const detail = useRwaDetail(id)

  if (detail.isError || detail.isPending)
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

  const d = detail.data
  const m = d.tokenized_market_data
  const onSolana = (d.tokens ?? []).filter((t) => t.platforms?.solana).length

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

      <Segmented<Mode>
        label="View"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'trade', label: 'Trade' },
          { value: 'charts', label: 'Charts' },
          { value: 'data', label: 'Data' },
        ]}
      />

      {mode === 'trade' && <TradePanel detail={d} />}

      {mode === 'data' && (
        <div className={cx(tiles, '[&_[data-tile-value]]:text-[17px]')}>
          <StatTile label="Tokenized market cap" value={usdCompact(m?.market_cap)} sub={<Change value={m?.market_cap_change_percentage_24h} />} />
          <StatTile label="Volume 24h" value={usdCompact(m?.total_volume)} />
          <StatTile label="24h range" value={`${usdPrice(m?.low_24h)} – ${usdPrice(m?.high_24h)}`} />
          <StatTile label="Tokenized versions" value={String(d.tokens?.length ?? 0)} sub={`${onSolana} on Solana`} />
        </div>
      )}

      {mode !== 'trade' && <TokenTabs detail={d} mode={mode} />}
    </article>
  )
}

const CHART_CHAINS = ['solana', 'ethereum', 'base', 'binance-smart-chain', 'arbitrum-one']

const TIMEFRAMES: { value: Timeframe; label: string }[] = [
  { value: '5m', label: '5m' },
  { value: '15m', label: '15m' },
  { value: '1h', label: '1H' },
  { value: '4h', label: '4H' },
  { value: '1d', label: '1D' },
]

/** Charts and Data are about one tokenized version; the picker is shared so the choice sticks between them. */
function TokenTabs({ detail, mode }: { detail: RwaDetailT; mode: Exclude<Mode, 'trade'> }) {
  const [picked, setPicked] = useState<string | null>(null)

  const tokens = (detail.tokens ?? []).filter((t) => CHART_CHAINS.some((c) => t.platforms?.[c]))
  const prices = useTokenPrices(
    tokens.map((t) => t.id),
    'usd',
  )

  const volume = new Map((prices.data ?? []).map((m) => [m.id, m.total_volume ?? 0]))
  const ranked = [...tokens].sort((a, b) => (volume.get(b.id) ?? 0) - (volume.get(a.id) ?? 0))
  const tokenId = picked ?? (prices.isPending ? null : (ranked[0]?.id ?? null))

  if (!tokens.length) return <div data-note className={note()}>No on-chain version of {detail.name} yet.</div>

  const picker = (
    <select className={cx(select, 'w-auto max-w-[320px]')} style={CARET} value={tokenId ?? ''} onChange={(e) => setPicked(e.target.value)} aria-label="Tokenized version">
      {ranked.map((t) => (
        <option key={t.id} value={t.id}>
          {t.issuer_details?.name ?? t.name} · {t.symbol.toUpperCase()}
        </option>
      ))}
    </select>
  )

  if (!tokenId) return <div className={skelBlock('tall')} />

  return mode === 'charts' ? (
    <ChartView tokenId={tokenId} picker={picker} />
  ) : (
    <section className={detailSection}>
      <div className={sectionHead}>{picker}</div>
      <TokenInsights tokenId={tokenId} />
    </section>
  )
}

function ChartView({ tokenId, picker }: { tokenId: string; picker: ReactNode }) {
  const [tf, setTf] = useState<Timeframe>('1h')
  const ohlcv = useCoinOhlcv(tokenId, tf)

  return (
    <section className={detailSection}>
      <div className={sectionHead}>
        {picker}
        <Segmented<Timeframe> label="Timeframe" value={tf} onChange={setTf} options={TIMEFRAMES} />
      </div>

      {ohlcv.isError ? (
        <ErrorNote error={ohlcv.error} what="Candles" onRetry={() => ohlcv.refetch()} />
      ) : ohlcv.isPending ? (
        <div className={skelBlock('tall')} />
      ) : ohlcv.data.candles.length ? (
        <>
          <CandleChart candles={ohlcv.data.candles} />
          <p className={cx(muted, small)}>
            On-chain trades on {chainLabel(PLATFORM_OF[ohlcv.data.network] ?? ohlcv.data.network)}, USD. Data by GeckoTerminal.
          </p>
        </>
      ) : (
        <div data-note className={note()}>No trades in this timeframe.</div>
      )}
    </section>
  )
}

const PLATFORM_OF: Record<string, string> = { solana: 'solana', eth: 'ethereum', base: 'base', bsc: 'binance-smart-chain', arbitrum: 'arbitrum-one' }
