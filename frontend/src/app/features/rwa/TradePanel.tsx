import { useMemo, useState } from 'react'
import { AssetIcon } from '../../components/ui/bits'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useTokenPrices } from '../../hooks/queries'
import type { RwaDetail } from '../../types'
import { asset, assetName, assetSub, badge, btn, CARET, cx, field, muted, note, num, select, skelBlock, small, tbl, tblWrap, thNum } from '../../components/ui/styles'
import { SwapDialog, type Side, type SwapTarget } from './SwapDialog'

const CURRENCIES = [
  { code: 'usd', label: 'USD' },
  { code: 'inr', label: 'INR' },
  { code: 'eur', label: 'EUR' },
  { code: 'gbp', label: 'GBP' },
  { code: 'jpy', label: 'JPY' },
  { code: 'aed', label: 'AED' },
  { code: 'sgd', label: 'SGD' },
  { code: 'aud', label: 'AUD' },
  { code: 'cad', label: 'CAD' },
  { code: 'chf', label: 'CHF' },
  { code: 'cny', label: 'CNY' },
  { code: 'hkd', label: 'HKD' },
  { code: 'krw', label: 'KRW' },
  { code: 'brl', label: 'BRL' },
  { code: 'usdc', label: 'USDC' },
  { code: 'sol', label: 'SOL' },
  { code: 'eth', label: 'ETH' },
  { code: 'btc', label: 'BTC' },
] as const

const FIAT = new Set(['usd', 'inr', 'eur', 'gbp', 'jpy', 'aed', 'sgd', 'aud', 'cad', 'chf', 'cny', 'hkd', 'krw', 'brl'])

function money(v: number | null | undefined, currency: string) {
  if (v == null || !Number.isFinite(v)) return '—'

  const abs = Math.abs(v)
  const digits = abs >= 1 ? 2 : abs >= 0.01 ? 4 : 8

  if (FIAT.has(currency)) {
    return v.toLocaleString('en-US', { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: digits, maximumFractionDigits: digits })
  }

  return `${v.toLocaleString('en-US', { maximumSignificantDigits: 6 })} ${currency.toUpperCase()}`
}

const qty = (v: number) => v.toLocaleString('en-US', { maximumSignificantDigits: 6 })

/** Every tokenized version of this asset and what your money gets you on each. */
export function TradePanel({ detail }: { detail: RwaDetail }) {
  const [amount, setAmount] = useState('1')
  const [currency, setCurrency] = useState('usd')
  const [swap, setSwap] = useState<{ target: SwapTarget; side: Side } | null>(null)

  const tokens = useMemo(() => detail.tokens ?? [], [detail.tokens])
  const ids = useMemo(() => tokens.map((t) => t.id).slice(0, 100), [tokens])
  const prices = useTokenPrices(ids, currency)

  const pay = Number(amount)
  const validPay = Number.isFinite(pay) && pay > 0

  const rows = useMemo(() => {
    const byId = new Map((prices.data ?? []).map((m) => [m.id, m]))

    const list = tokens
      .map((token) => ({ token, market: byId.get(token.id) }))
      .filter((r) => r.market?.current_price)
      .sort((a, b) => (b.market!.total_volume ?? 0) - (a.market!.total_volume ?? 0))

    const topVolume = list[0]?.market?.total_volume ?? 0
    const liquid = list.filter((r) => (r.market!.total_volume ?? 0) >= topVolume * 0.01)

    // Some tokens track a different unit (gold per gram vs per ounce), so only compare like with like.
    const sorted = liquid.map((r) => r.market!.current_price!).sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0
    const comparable = liquid.filter((r) => Math.abs(r.market!.current_price! / median - 1) <= 0.03)

    const best = comparable.reduce<(typeof list)[number] | undefined>((acc, r) => (!acc || r.market!.current_price! < acc.market!.current_price! ? r : acc), undefined)

    return list.map((r) => ({ ...r, best: r === best && comparable.length > 1 }))
  }, [prices.data, tokens])

  const cur = currency.toUpperCase()

  return (
    <section className="grid gap-4" aria-label={`Trade ${detail.name}`}>
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <label className="grid gap-[6px]">
          <span className={cx(muted, small)}>You pay</span>
          <span className="flex gap-[6px]">
            <input className={cx(field, 'min-w-0 w-[140px] tabular-nums')} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} aria-label="Amount" />
            <select className={cx(select, 'w-24')} style={CARET} value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency">
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </span>
        </label>
        <p className={cx(muted, small)}>
          {rows.length > 0 && `${rows.length} versions on Solana, most traded first.`}
        </p>
      </div>

      {prices.isError ? (
        <ErrorNote error={prices.error} what="Token prices" onRetry={() => prices.refetch()} />
      ) : prices.isPending && ids.length ? (
        <div className={skelBlock()} />
      ) : !rows.length ? (
        <div data-note className={note()}>No tradeable Solana version of {detail.name} is listed yet.</div>
      ) : (
        <div className={cx(tblWrap, 'border border-hair rounded-[10px]')}>
          <table className={tbl()}>
            <thead>
              <tr>
                <th>Issuer</th>
                <th className={thNum}>{validPay ? `${qty(pay)} ${cur}` : `1 ${cur}`} =</th>
                <th className={thNum}>Price</th>
                <th className={thNum}>Volume 24h</th>
                <th className={thNum}>Trade</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ token, market, best }) => {
                const price = market!.current_price!
                const sym = token.symbol.toUpperCase()
                const mint = token.platforms?.solana
                const open = (side: Side) =>
                  mint && setSwap({ side, target: { mint, coinId: token.id, symbol: sym, issuer: token.issuer_details?.name ?? token.name, image: market!.image } })

                return (
                  <tr key={token.id} className={best ? 'bg-[rgba(61,123,240,0.06)]' : undefined}>
                    <td>
                      <div className={asset}>
                        <AssetIcon src={market!.image} name={token.name} size={28} />
                        <div>
                          <div className={assetName}>{token.issuer_details?.name ?? token.name}</div>
                          <div className={assetSub}>
                            {sym}
                            {best && <span className={badge('best')}>Most for your money</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={cx(num, 'font-semibold whitespace-nowrap')}>
                      {qty((validPay ? pay : 1) / price)} <span className={muted}>{sym}</span>
                    </td>
                    <td className={num}>{money(price, currency)}</td>
                    <td className={cx(num, muted)}>{money(market!.total_volume, currency)}</td>
                    <td className={num}>
                      {mint && (
                        <span className="inline-flex gap-[6px]">
                          <button type="button" className={btn('solid', 'sm')} onClick={() => open('buy')} aria-label={`Buy ${sym}`}>
                            Buy
                          </button>
                          <button type="button" className={btn('ghost', 'sm')} onClick={() => open('sell')} aria-label={`Sell ${sym}`}>
                            Sell
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {swap && <SwapDialog key={`${swap.target.mint}-${swap.side}`} target={swap.target} initialSide={swap.side} onClose={() => setSwap(null)} />}
    </section>
  )
}
