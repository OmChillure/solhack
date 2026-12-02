import { pct } from '../../lib/format'

/** Signed % change. Direction is carried by the arrow and sign, colour only reinforces. */
export function Change({ value, digits = 2 }: { value: number | string | null | undefined; digits?: number }) {
  const v = typeof value === 'string' ? Number(value) : value
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="muted">—</span>
  const dir = v > 0 ? 'up' : v < 0 ? 'down' : 'flat'
  return (
    <span className={`chg chg--${dir}`}>
      <span aria-hidden="true">{dir === 'up' ? '▲' : dir === 'down' ? '▼' : '•'}</span> {pct(v, digits)}
    </span>
  )
}
