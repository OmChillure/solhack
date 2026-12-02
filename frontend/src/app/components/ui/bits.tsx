import { useState, type ReactNode } from 'react'

export function StatTile({ label, value, sub, loading }: { label: string; value: ReactNode; sub?: ReactNode; loading?: boolean }) {
  return (
    <div className="tile">
      <div className="tile__label">{label}</div>
      <div className="tile__value">{loading ? <span className="skel skel--lg" /> : value}</div>
      {sub !== undefined && <div className="tile__sub">{loading ? <span className="skel" /> : sub}</div>}
    </div>
  )
}

export function SkeletonRows({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} className="skel-row" aria-hidden="true">
          {Array.from({ length: cols }, (_, c) => (
            <td key={c}>
              <span className="skel" />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** bStocks logos ship with a gold ring baked into the image (outer ~4–9%); zoom past it. */
const RINGED_LOGO = /bstocks/i

/** Every logo rendered as the same clean circle, whatever shape the source image is. */
export function AssetIcon({ src, name, size = 24 }: { src?: string | null; name: string; size?: number }) {
  const [broken, setBroken] = useState(false)
  if (!src || broken)
    return (
      <span className="icon icon--fallback" style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }} aria-hidden="true">
        {name.slice(0, 1).toUpperCase()}
      </span>
    )
  return (
    <span className="icon" style={{ width: size, height: size }} aria-hidden="true">
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className={RINGED_LOGO.test(src) ? 'icon__img icon__img--crop' : 'icon__img'}
        onError={() => setBroken(true)}
      />
    </span>
  )
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="mini-btn"
      onClick={async (e) => {
        e.stopPropagation()
        await navigator.clipboard.writeText(text)
        setDone(true)
        setTimeout(() => setDone(false), 1200)
      }}
      aria-label={`${label} ${text}`}
    >
      {done ? 'Copied' : label}
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'is-on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Attribution() {
  return (
    <a className="attribution" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
      Data by CoinGecko API
    </a>
  )
}
