import { pct } from '../../lib/format'
import { cx } from './styles'

/** % change. Direction is carried by the arrow (read out as up/down), colour only reinforces. */
export function Change({ value, digits = 2 }: { value: number | string | null | undefined; digits?: number }) {
  const v = typeof value === 'string' ? Number(value) : value
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="text-fg-2">—</span>
  const dir = v > 0 ? 'up' : v < 0 ? 'down' : 'flat'
  return (
    <span className={cx('tabular-nums whitespace-nowrap', dir === 'up' ? 'text-good-text' : dir === 'down' ? 'text-bad-text' : 'text-fg-2')}>
      <span aria-hidden="true" className="inline-block text-[clamp(8px,0.45em,13px)] align-[0.2em] mr-[0.15em]">{dir === 'up' ? '▲' : dir === 'down' ? '▼' : '•'}</span>
      {dir !== 'flat' && <span className="sr-only">{dir === 'up' ? 'up' : 'down'}</span>} {pct(Math.abs(v), digits).replace('+', '')}
    </span>
  )
}
