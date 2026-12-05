import { CandlestickSeries, ColorType, CrosshairMode, HistogramSeries, createChart, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef, useState } from 'react'
import { usdCompact, usdPrice } from '../../lib/format'
import type { Candle } from '../../types'

const UP = '#0aac23'
const DOWN = '#dc3c3d'

/** TradingView candlestick chart with volume bars and an OHLCV legend that follows the crosshair. */
export function CandleChart({ candles, height = 440 }: { candles: Candle[]; height?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<Candle | null>(null)

  useEffect(() => {
    setHover(null)
    if (!box.current || !candles.length) return

    const last = candles[candles.length - 1]!.close
    const precision = last >= 1 ? 2 : last >= 0.01 ? 4 : 8

    const chart = createChart(box.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#a1a1aa', fontFamily: 'Inter Tight, sans-serif', attributionLogo: true },
      grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.09)' },
      timeScale: { borderColor: 'rgba(255,255,255,0.09)', timeVisible: true, secondsVisible: false },
      crosshair: { mode: CrosshairMode.Normal },
    })

    const price = chart.addSeries(CandlestickSeries, {
      upColor: UP,
      downColor: DOWN,
      wickUpColor: UP,
      wickDownColor: DOWN,
      borderVisible: false,
      priceFormat: { type: 'price', precision, minMove: 10 ** -precision },
    })
    price.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.26 } })

    const volume = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: '' })
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })

    price.setData(candles.map((k) => ({ time: k.time as UTCTimestamp, open: k.open, high: k.high, low: k.low, close: k.close })))
    volume.setData(candles.map((k) => ({ time: k.time as UTCTimestamp, value: k.volume, color: k.close >= k.open ? 'rgba(10,172,35,0.45)' : 'rgba(220,60,61,0.45)' })))
    chart.timeScale().fitContent()

    const byTime = new Map(candles.map((k) => [k.time, k]))
    chart.subscribeCrosshairMove((p) => setHover(p.time ? (byTime.get(p.time as number) ?? null) : null))

    return () => chart.remove()
  }, [candles])

  const k = hover ?? candles[candles.length - 1]

  return (
    <div className="candles">
      {k && (
        <div className="candles__legend">
          <span>O <b>{usdPrice(k.open)}</b></span>
          <span>H <b>{usdPrice(k.high)}</b></span>
          <span>L <b>{usdPrice(k.low)}</b></span>
          <span>
            C <b className={k.close >= k.open ? 'up' : 'down'}>{usdPrice(k.close)}</b>
          </span>
          <span>V <b>{usdCompact(k.volume)}</b></span>
        </div>
      )}
      <div ref={box} style={{ height }} />
    </div>
  )
}
