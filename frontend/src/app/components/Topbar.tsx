import { usePrivy } from '@privy-io/react-auth'
import { useEffect, useRef, useState } from 'react'
import { useSearch } from '../hooks/queries'
import { shortAddr } from '../lib/format'
import { queryClient } from '../providers/queryClient'
import { AssetIcon, CopyButton } from './ui/bits'

export function Topbar({
  wallet,
  onOpenRwa,
  onOpenCoin,
}: {
  wallet: string | null
  onOpenRwa: (id: string) => void
  onOpenCoin: (id: string) => void
}) {
  const { logout } = usePrivy()
  return (
    <header className="topbar">
      <a className="topbar__brand" href="/">
        <span className="brand-mark" aria-hidden="true" />
        Umbra
      </a>
      <GlobalSearch onOpenRwa={onOpenRwa} onOpenCoin={onOpenCoin} />
      <div className="topbar__right">
        {wallet && (
          <span className="wallet" title={wallet}>
            <i className="wallet__dot" aria-hidden="true" />
            {shortAddr(wallet)}
            <CopyButton text={wallet} />
          </span>
        )}
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={async () => {
            await logout()
            queryClient.clear()
          }}
        >
          Sign out
        </button>
      </div>
    </header>
  )
}

function GlobalSearch({ onOpenRwa, onOpenCoin }: { onOpenRwa: (id: string) => void; onOpenCoin: (id: string) => void }) {
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const t = setTimeout(() => setQ(text), 250)
    return () => clearTimeout(t)
  }, [text])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const res = useSearch(q)
  const rwas = res.data?.rwas?.slice(0, 6) ?? []
  const coins = res.data?.coins?.slice(0, 6) ?? []
  const pick = (fn: () => void) => {
    fn()
    setOpen(false)
    setText('')
  }

  return (
    <div className="search" ref={box}>
      <input
        className="input"
        type="search"
        placeholder="Search assets, tokens, tickers…"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        aria-label="Search CoinGecko"
        aria-expanded={open && q.length >= 2}
        aria-controls="search-results"
      />
      {open && q.trim().length >= 2 && (
        <div className="search__pop" id="search-results" role="listbox">
          {res.isPending && <div className="search__empty">Searching…</div>}
          {res.isError && <div className="search__empty">Search failed: {(res.error as Error).message}</div>}
          {res.data && !rwas.length && !coins.length && <div className="search__empty">No results for “{q}”.</div>}
          {rwas.length > 0 && <div className="search__group">Real-world assets</div>}
          {rwas.map((r) => (
            <button key={`r-${r.id}`} type="button" role="option" className="search__item" onClick={() => pick(() => onOpenRwa(r.id))}>
              <span className="icon icon--fallback" aria-hidden="true">
                {r.name.slice(0, 1)}
              </span>
              <span>{r.name}</span>
              <span className="muted">{r.symbol.toUpperCase()}</span>
              <span className={`badge badge--${r.asset_type}`}>{r.asset_type}</span>
            </button>
          ))}
          {coins.length > 0 && <div className="search__group">Tokens</div>}
          {coins.map((c) => (
            <button key={`c-${c.id}`} type="button" role="option" className="search__item" onClick={() => pick(() => onOpenCoin(c.id))}>
              <AssetIcon src={c.thumb} name={c.name} size={20} />
              <span>{c.name}</span>
              <span className="muted">{c.symbol.toUpperCase()}</span>
              {c.market_cap_rank && <span className="muted small">#{c.market_cap_rank}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
