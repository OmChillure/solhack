import { pct } from '../../lib/format'
import { cx } from './styles'

/** % change. Direction is carried by the arrow (read out as up/down), colour only reinforces. */
export function Change({ value, digits = 2, bigArrow = false }: { value: number | string | null | undefined; digits?: number; /** Headline use: a larger arrow. */ bigArrow?: boolean }) {
  const v = typeof value === 'string' ? Number(value) : value
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="text-fg-2">—</span>
  const dir = v > 0 ? 'up' : v < 0 ? 'down' : 'flat'
  return (
    <span className={cx('tabular-nums whitespace-nowrap', dir === 'up' ? 'text-good-text' : dir === 'down' ? 'text-bad-text' : 'text-fg-2')}>
      {/* Outer span is in the number's own size, so the lift scales with it and centres the small arrow on the digits. */}
      <span aria-hidden="true" className={cx('relative mr-[0.15em]', bigArrow ? '-top-[0.1em]' : '-top-[0.18em]')}>
        <span className={bigArrow ? 'text-[0.7em]' : 'text-[clamp(9px,0.5em,17px)]'}>{dir === 'up' ? '▲' : dir === 'down' ? '▼' : '•'}</span>
      </span>
      {dir !== 'flat' && <span className="sr-only">{dir === 'up' ? 'up' : 'down'}</span>} {pct(Math.abs(v), digits).replace('+', '')}
    </span>
  )
}
