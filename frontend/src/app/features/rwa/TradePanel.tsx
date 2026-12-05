import { useMemo, useState } from 'react'
import { AssetIcon } from '../../components/ui/bits'
import { ErrorNote } from '../../components/ui/ErrorNote'
import { useTokenPrices } from '../../hooks/queries'
import type { RwaDetail } from '../../types'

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

  const tokens = detail.tokens ?? []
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
    <section className="trade" aria-label={`Trade ${detail.name}`}>
      <div className="trade__bar">
        <label className="trade__pay">
          <span className="muted small">You pay</span>
          <span className="trade__field">
            <input className="input trade__amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} aria-label="Amount" />
            <select className="input trade__cur" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency">
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </span>
        </label>
        <p className="muted small">
          {rows.length > 0 && `${rows.length} tokenized versions, most traded first.`}
        </p>
      </div>

      {prices.isError ? (
        <ErrorNote error={prices.error} what="Token prices" onRetry={() => prices.refetch()} />
      ) : prices.isPending && ids.length ? (
        <div className="skel-block" />
      ) : !rows.length ? (
        <div className="note">No tradeable tokenized version of {detail.name} is listed yet.</div>
      ) : (
        <div className="tbl-wrap trade__list">
          <table className="tbl">
            <thead>
              <tr>
                <th>Issuer</th>
                <th className="num">{validPay ? `${qty(pay)} ${cur}` : `1 ${cur}`} =</th>
                <th className="num">Price</th>
                <th className="num">Volume 24h</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ token, market, best }) => {
                const price = market!.current_price!
                const sym = token.symbol.toUpperCase()

                return (
                  <tr key={token.id} className={best ? 'is-best' : ''}>
                    <td>
                      <div className="asset">
                        <AssetIcon src={market!.image} name={token.name} size={28} />
                        <div>
                          <div className="asset__name">{token.issuer_details?.name ?? token.name}</div>
                          <div className="asset__sub">
                            {sym}
                            {best && <span className="badge badge--best">Most for your money</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="num trade__qty">
                      {qty((validPay ? pay : 1) / price)} <span className="muted">{sym}</span>
                    </td>
                    <td className="num">{money(price, currency)}</td>
                    <td className="num muted">{money(market!.total_volume, currency)}</td>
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
