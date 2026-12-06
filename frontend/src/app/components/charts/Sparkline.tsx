/**
 * 7-day trend glyph for table rows. De-emphasised (slate) line with the latest
 * point marked; the adjacent "7d" column carries the exact value, so this is
 * decorative (aria-hidden).
 */
export function Sparkline({ values, width = 112, height = 32 }: { values?: number[]; width?: number; height?: number }) {
  const pts = (values ?? []).filter((v) => Number.isFinite(v))
  if (pts.length < 2) return <span className="block w-28 h-px bg-hair" aria-hidden="true" />

  // Downsample to ≤ 56 points: plenty for 112px and keeps the DOM light.
  const step = Math.max(1, Math.floor(pts.length / 56))
  const s = pts.filter((_, i) => i % step === 0 || i === pts.length - 1)
  const min = Math.min(...s)
  const max = Math.max(...s)
  const pad = 3
  const x = (i: number) => pad + (i / (s.length - 1)) * (width - pad * 2)
  const y = (v: number) => (max === min ? height / 2 : pad + (1 - (v - min) / (max - min)) * (height - pad * 2))
  const d = s.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const lx = x(s.length - 1)
  const ly = y(s[s.length - 1]!)
  const up = s[s.length - 1]! >= s[0]!

  return (
    <svg className="block" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={d} fill="none" stroke="var(--viz-muted)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="2.5" fill={up ? 'var(--good)' : 'var(--bad)'} stroke="var(--surface)" strokeWidth="1.5" />
    </svg>
  )
}
