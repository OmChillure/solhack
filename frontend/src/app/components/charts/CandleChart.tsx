import { CandlestickSeries, ColorType, CrosshairMode, HistogramSeries, createChart, type UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../../../lib/theme'
import { usdCompact, usdPrice } from '../../lib/format'
import type { Candle } from '../../types'
import { cx } from '../ui/styles'

const legendValue = 'font-medium'

const UP = '#0aac23'
const DOWN = '#dc3c3d'

/** Axis / grid colours from the active theme's CSS variables. */
function chartColors() {
  const css = getComputedStyle(document.documentElement)
  const dark = document.documentElement.dataset.theme === 'dark'
  return {
    layout: { textColor: css.getPropertyValue('--text-2').trim() || '#a1a1aa' },
    grid: {
      vertLines: { color: dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)' },
      horzLines: { color: dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)' },
    },
    rightPriceScale: { borderColor: css.getPropertyValue('--hair').trim() },
    timeScale: { borderColor: css.getPropertyValue('--hair').trim() },
  }
}

/** TradingView candlestick chart with volume bars and an OHLCV legend that follows the crosshair. */
export function CandleChart({ candles, height = 440 }: { candles: Candle[]; height?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<Candle | null>(null)
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    setHover(null)
    if (!box.current || !candles.length) return

    const last = candles[candles.length - 1]!.close
    const precision = last >= 1 ? 2 : last >= 0.01 ? 4 : 8

    const chart = createChart(box.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, fontFamily: 'Inter Tight, sans-serif', attributionLogo: true },
      timeScale: { timeVisible: true, secondsVisible: false },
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
    chart.applyOptions(chartColors())
    chart.timeScale().fitContent()
    chartRef.current = chart

    const byTime = new Map(candles.map((k) => [k.time, k]))
    chart.subscribeCrosshairMove((p) => setHover(p.time ? (byTime.get(p.time as number) ?? null) : null))

    return () => {
      chartRef.current = null
      chart.remove()
    }
  }, [candles])

  // Re-colour axes and grid in place when the theme flips (keeps zoom and scroll).
  useEffect(() => {
    chartRef.current?.applyOptions(chartColors())
  }, [theme])

  const k = hover ?? candles[candles.length - 1]

  return (
    <div className="relative border border-hair rounded-[6px] pt-2 px-1 pb-1">
      {k && (
        <div className="absolute top-[10px] left-[14px] z-2 flex flex-wrap gap-3 text-[12px] text-fg-3 pointer-events-none tabular-nums">
          <span>O <b className={cx(legendValue, 'text-fg')}>{usdPrice(k.open)}</b></span>
          <span>H <b className={cx(legendValue, 'text-fg')}>{usdPrice(k.high)}</b></span>
          <span>L <b className={cx(legendValue, 'text-fg')}>{usdPrice(k.low)}</b></span>
          <span>
            C <b className={cx(legendValue, k.close >= k.open ? 'text-good-text' : 'text-bad-text')}>{usdPrice(k.close)}</b>
          </span>
          <span>V <b className={cx(legendValue, 'text-fg')}>{usdCompact(k.volume)}</b></span>
        </div>
      )}
      <div ref={box} style={{ height }} />
    </div>
  )
}
