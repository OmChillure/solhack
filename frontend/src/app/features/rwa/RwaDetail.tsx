import { useMemo, useState, type ReactNode } from 'react'
import { AssetIcon } from '../../components/ui/bits'
import { Change } from '../../components/ui/Change'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { BackButton } from '../../components/ui/BackButton'
import { StarButton } from '../../components/ui/StarButton'
import { useCoinChart, useRwaDetail, useTokenPrices } from '../../hooks/queries'
import { TYPE_LABEL } from '../../lib/constants'
import { usdCompact, usdPrice } from '../../lib/format'
import type { CoinMarket, RwaDetail as RwaDetailT } from '../../types'
import { LineChart, type Period } from '../funds/FundChart'
import { Sparkline, useSparklines } from '../funds/Sparkline'
import { TokenInsights } from './TokenInsights'
import { SwapCard } from './SwapCard'
import type { SwapTarget } from './SwapDialog'
import {
  assetName,
  assetSub,
  badge,
  cx,
  detail as detailPage,
  detailHead,
  muted,
  note,
  num,
  panelFlush,
  skelBlock,
  small,
  tbl,
  tblWrap,
  thNum,
} from '../../components/ui/styles'

type Token = NonNullable<RwaDetailT['tokens']>[number]
type Version = { token: Token; market: CoinMarket; best: boolean }

const PERIOD_LABEL: Record<Period, string> = { '1': 'Today', '90': 'Past 3 months', '365': 'Past year' }
const chip = 'h-7 px-[10px] inline-flex items-center rounded-full bg-surface-2 text-[13px] font-medium'

/**
 * Every Solana version of the asset with a price, most traded first. "Most for your money" goes to
 * the cheapest among liquid versions (1%+ of the top volume) priced within 3% of the median, since
 * some versions track a different unit (gold per gram vs per ounce).
 */
function useVersions(tokens: Token[]) {
  const prices = useTokenPrices(tokens.map((t) => t.id).slice(0, 100), 'usd')
  const versions = useMemo<Version[]>(() => {
    const byId = new Map((prices.data ?? []).map((m) => [m.id, m]))
    const list = tokens
      .flatMap((token) => {
        const market = byId.get(token.id)
        return market?.current_price ? [{ token, market }] : []
      })
      .sort((a, b) => (b.market.total_volume ?? 0) - (a.market.total_volume ?? 0))
    const top = list[0]?.market.total_volume ?? 0
    const liquid = list.filter((r) => (r.market.total_volume ?? 0) >= top * 0.01)
    const sorted = liquid.map((r) => r.market.current_price!).sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0
    const comparable = liquid.filter((r) => Math.abs(r.market.current_price! / median - 1) <= 0.03)
    const best = comparable.reduce<(typeof list)[number] | undefined>((acc, r) => (!acc || r.market.current_price! < acc.market.current_price! ? r : acc), undefined)
    return list.map((r) => ({ ...r, best: r === best && comparable.length > 1 }))
  }, [prices.data, tokens])
  return { versions, prices }
}

const issuerOf = (t: Token) => t.issuer_details?.name ?? t.name

export function RwaDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const detail = useRwaDetail(id)
  const [picked, setPicked] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('90')

  // Only Solana versions (xStocks and the like) are shown anywhere on this page.
  const tokens = useMemo(() => (detail.data?.tokens ?? []).filter((t) => t.platforms?.solana), [detail.data])
  const { versions, prices } = useVersions(tokens)
  const sparks = useSparklines(versions.map((v) => v.token.id))

  // The chart, headline and buy box follow one version: the picked one, else the best priced, else the most traded.
  const current = versions.find((v) => v.token.id === picked) ?? versions.find((v) => v.best) ?? versions[0]
  const chart = useCoinChart(current?.token.id ?? null, period)

  if (!detail.data)
    return (
      <article className={detailPage}>
        <header className={detailHead}>
          <BackButton onClick={onBack} />
        </header>
        {detail.isError ? <ErrorNote error={detail.error} what="This asset" onRetry={() => detail.refetch()} /> : <div className={skelBlock('tall')} />}
      </article>
    )

  const d = detail.data
  const m = d.tokenized_market_data
  const points = chart.data?.prices ?? []
  const first = points[0]?.[1]
  const last = points.at(-1)?.[1]
  const periodChange = period === '1' ? (current?.market.price_change_percentage_24h ?? m?.price_change_percentage_24h) : first && last ? (last / first - 1) * 100 : null
  const sym = current?.token.symbol.toUpperCase()

  const swapVersions: SwapTarget[] = versions.flatMap((v) =>
    v.token.platforms?.solana ? [{ mint: v.token.platforms.solana, coinId: v.token.id, symbol: v.token.symbol.toUpperCase(), issuer: issuerOf(v.token), image: v.market.image }] : [],
  )
  const currentMint = current?.token.platforms?.solana
  const tradeCard =
    swapVersions.length && currentMint ? (
      <SwapCard versions={swapVersions} mint={currentMint} best={versions.find((v) => v.best)?.token.platforms?.solana} onPick={(m) => setPicked(versions.find((v) => v.token.platforms?.solana === m)?.token.id ?? null)} />
    ) : null

  return (
    <article className={detailPage}>
      <nav className="text-[14px] text-fg-3" aria-label="Breadcrumb">
        <button type="button" onClick={onBack} className="p-0 border-0 bg-transparent text-fg-3 cursor-pointer hover:text-fg">
          Assets
        </button>{' '}
        / <span className="text-fg">{d.name}</span>
      </nav>

      {/* One scrolling column on the left; the trade card stays in view on the right. */}
      <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-8 items-start max-[1099px]:grid-cols-1">
        <div className="grid gap-5 min-w-0">
          <header className="grid">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <AssetIcon src={d.image?.large} name={d.name} size={40} />
                <h2 className="m-0 text-[34px] leading-[1.1] font-semibold tracking-[-0.02em] truncate max-phone:text-[28px]">{d.name}</h2>
                <StarButton kind="rwa" assetId={d.id} label={d.name} />
              </div>
              <div className="shrink-0 pt-[2px] text-right">
                <div className="text-[24px] leading-none font-semibold tracking-[-0.02em] tabular-nums max-phone:text-[20px]">{usdPrice(current?.market.current_price ?? m?.current_price)}</div>
                <div className="mt-[6px] flex items-baseline justify-end gap-2 text-[14px]">
                  <Change value={periodChange} />
                  <span className="text-[13px] text-fg-3 max-phone:hidden">{PERIOD_LABEL[period]}</span>
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-[6px]">
              <span className={chip}>{d.symbol.toUpperCase()}</span>
              <span className={chip}>{TYPE_LABEL[d.asset_type]}</span>
              {versions.length > 0 && <span className={chip}>{versions.length === 1 ? '1 version on Solana' : `${versions.length} versions on Solana`}</span>}
            </div>
          </header>

          {!tokens.length ? (
            <div data-note className={note()}>No Solana version of {d.name} yet.</div>
          ) : (
            <LineChart points={points} name={`${sym ?? d.name} price`} period={period} onPeriod={setPeriod} unit="usd" loading={chart.isLoading || prices.isPending} failed={chart.isError} />
          )}

          <div className="hidden max-[1099px]:block">{tradeCard}</div>

          {prices.isError ? (
            <ErrorNote error={prices.error} what="Token prices" onRetry={() => prices.refetch()} />
          ) : prices.isPending && tokens.length ? (
            <div className={skelBlock()} />
          ) : versions.length > 0 ? (
            <section className={cx(panelFlush, 'min-w-0 overflow-hidden')} aria-label="Versions on Solana">
              <div className="flex items-center gap-2 px-5 py-4">
                <h3 className="m-0 text-[15px] font-semibold">Versions on Solana</h3>
                <span className="min-w-[24px] h-[22px] px-[7px] grid place-items-center rounded-full bg-surface-3 text-[12px] font-medium tabular-nums text-fg-2">{versions.length}</span>
                <span className={cx(muted, small, 'ml-auto max-phone:hidden')}>Most traded first</span>
              </div>
              <div className={cx(tblWrap, 'border-t border-hair')}>
                <table className={cx(tbl({ click: true }), '[&_th]:px-[10px] [&_td]:px-[10px]')}>
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th className={thNum}>Price</th>
                      <th className={thNum}>Today</th>
                      <th className={thNum}>Volume 24h</th>
                      <th className={thNum}>Last 7 days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {versions.map((v) => {
                      const on = v === current
                      const select = () => setPicked(v.token.id)
                      return (
                        <tr
                          key={v.token.id}
                          className={cx('transition-colors', on && 'bg-surface-2')}
                          onClick={select}
                          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), select())}
                          tabIndex={0}
                          aria-selected={on}
                          aria-label={`Show ${issuerOf(v.token)} ${v.token.symbol.toUpperCase()}`}
                        >
                          <td>
                            <div className="flex items-center gap-[10px]">
                              <AssetIcon src={v.market.image} name={v.token.name} size={26} />
                              <div className="min-w-0">
                                <div className={cx(assetName, 'truncate max-w-[180px]')} title={issuerOf(v.token)}>{issuerOf(v.token)}</div>
                                <div className={cx(assetSub, 'flex items-center gap-[6px]')}>
                                  {v.token.symbol.toUpperCase()}
                                  {v.best && <span className={badge('best')}>Most for your money</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className={num}>{usdPrice(v.market.current_price)}</td>
                          <td className={num}>
                            <Change value={v.market.price_change_percentage_24h} />
                          </td>
                          <td className={cx(num, muted)}>{usdCompact(v.market.total_volume)}</td>
                          <td className={num}>
                            <Sparkline prices={sparks.data?.get(v.token.id)} width={84} height={30} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : tokens.length ? (
            <div data-note className={note()}>No tradeable Solana version of {d.name} is listed yet.</div>
          ) : null}

          <Collapsible title="Market data" sub="All tokenized versions together">
            <dl className="m-0 grid grid-cols-4 gap-4 max-tablet:grid-cols-2">
              <Stat label="Tokenized market cap" value={usdCompact(m?.market_cap)} />
              <Stat label="Volume 24h" value={usdCompact(m?.total_volume)} />
              <Stat label="24h range" value={`${usdPrice(m?.low_24h)} – ${usdPrice(m?.high_24h)}`} />
              <Stat label="Versions on Solana" value={String(tokens.length)} />
            </dl>
          </Collapsible>

          {current && (
            <Collapsible title={`About ${sym}`} sub={`${issuerOf(current.token)}’s token: checks, categories and news`}>
              <TokenInsights tokenId={current.token.id} />
            </Collapsible>
          )}

          <p className={cx(muted, small, 'm-0')}>Not financial advice. Tokenized stocks track the share price; they are not the shares themselves. Prices from the CoinGecko API.</p>
        </div>

        <div className="sticky top-[76px] max-[1099px]:hidden">{tradeCard}</div>
      </div>

    </article>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 min-w-0">
      <dt className="text-[12px] text-fg-3">{label}</dt>
      <dd className="m-0 text-[15px] font-medium tabular-nums truncate">{value}</dd>
    </div>
  )
}

/** A closed-by-default section, styled like the fund page's. */
function Collapsible({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <details className={cx(panelFlush, 'group/c')}>
      <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="m-0 text-[15px] font-semibold">{title}</h3>
          {sub && <span className={cx(muted, small)}>{sub}</span>}
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fg-3 transition-transform duration-200 group-open/c:rotate-180" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <div className="grid content-start gap-3 px-5 pb-5">{children}</div>
    </details>
  )
}
