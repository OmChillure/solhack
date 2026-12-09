import { useMemo } from 'react'

/** FNV-1a over the address, then a small PRNG, so the same wallet always draws the same roll. */
function seeded(addr: string) {
  let h = 2166136261
  for (let i = 0; i < addr.length; i++) h = Math.imul(h ^ addr.charCodeAt(i), 16777619)
  let s = h >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One wallet's look: a hue (dark ground for about one in five), and a turn. The shape never changes. */
export function rollFor(addr: string) {
  const r = seeded(addr)
  const hue = Math.floor(r() * 360)
  const dark = r() < 0.22
  // Position: one of eight turns, always centred.
  const turn = Math.floor(r() * 8) * 45
  return {
    turn,
    bg: dark ? `oklch(0.3 0.03 ${hue})` : `oklch(0.93 0.05 ${hue})`,
    ink: dark ? `oklch(0.86 0.1 ${hue})` : `oklch(0.42 0.12 ${hue})`,
  }
}

/**
 * A wallet's avatar: the exact Tape mark on a round ground, turned and placed by the address,
 * in colours picked from it, so each wallet has its own and it is the same everywhere it shows.
 */
export function TapeAvatar({ address, size = 28, className }: { address?: string | null; size?: number; className?: string }) {
  const g = useMemo(() => (address ? rollFor(address) : null), [address])
  if (!g)
    return <span className={className} style={{ width: size, height: size, borderRadius: 999, background: 'var(--hair-strong)', display: 'block', flex: 'none' }} aria-hidden="true" />
  // TapeMark's geometry, scaled to sit inside the circle with room around it.
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={{ display: 'block', flex: 'none' }} aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="50" fill={g.bg} />
      <g transform={`translate(50 50) rotate(${g.turn}) scale(0.58) translate(-47.5 -50)`} fill="none" stroke={g.ink} strokeWidth="8.5" strokeLinecap="round">
        <circle cx="50" cy="50" r="9" />
        <path d="M28.79 71.21 A30 30 0 0 0 80 50 A30 30 0 0 0 50 20 A30 30 0 0 0 20 50 L20 60 Q20 66 15 71.5" />
      </g>
    </svg>
  )
}
