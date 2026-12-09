import { usePrivy } from '@privy-io/react-auth'
import { TapeAvatar } from './TapeAvatar'
import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import { useConnect } from '../hooks/useConnect'
import { TapeMark } from '../../components/TapeMark'
import { ThemeToggle } from '../../components/ThemeToggle'
import { useTheme } from '../../lib/theme'
import { shortAddr } from '../lib/format'
import { queryClient } from '../providers/queryClient'
import { btn, cx } from './ui/styles'

const menuItem =
  'flex items-center w-full h-[34px] py-0 px-[10px] border-0 rounded-[6px] bg-transparent [font:inherit] text-[14px] text-left no-underline cursor-pointer hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none'


export type Section = 'funds' | 'assets' | 'portfolio' | 'tools'

/** The one row of navigation: no second tab row under it. */
const SECTIONS: { id: Section; label: string }[] = [
  { id: 'funds', label: 'Funds' },
  { id: 'assets', label: 'Assets' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'tools', label: 'Tools' },
]

export function Topbar({
  wallet,
  section,
  onNavigate,
  onOpenProfile,
  profileOpen = false,
}: {
  wallet: string | null
  /** The highlighted top-level section; none while the profile is open. */
  section: Section | null
  onNavigate: (s: Section) => void
  onOpenProfile: () => void
  profileOpen?: boolean
}) {
  const { ready, authenticated, connect } = useConnect()
  const { theme } = useTheme()
  return (
    <header
      className={cx(
        // the bar itself is see-through; ::before paints its background and line across the full window width
        'sticky top-0 z-20 flex items-center gap-5 h-16 mx-[calc(-1*clamp(16px,2.5vw,40px))] px-[clamp(16px,2.5vw,40px)]',
        "before:content-[''] before:absolute before:inset-[0_auto_0_50%] before:-z-1 before:w-screen before:[transform:translateX(-50%)] before:bg-bar-bg before:backdrop-blur-[14px] before:border-b before:border-hair",
        'max-tablet:gap-3 max-phone:flex-wrap max-phone:h-auto max-phone:min-h-14 max-phone:pt-[10px] max-phone:pb-2 max-phone:gap-y-[6px]',
      )}
    >
      <a className="flex items-center gap-[10px] font-semibold text-[16px] no-underline max-tablet:text-[0px] max-tablet:gap-0" href="/">
        <span className="flex items-center gap-[0.24em] text-[24px]"><TapeMark color={theme === 'dark' ? '#b4b4ba' : '#3d3e43'} /><span className="font-wordmark font-extrabold [font-synthesis:none] text-tape-ink tracking-[-0.03em] normal-case leading-none whitespace-nowrap text-[24px] max-tablet:hidden">tape.</span></span>
      </a>
      <NavSwitch section={section} onNavigate={onNavigate} />
      <div className="flex items-center gap-3 ml-auto max-phone:contents">
        {/* Hackathon rule + CoinGecko API terms: every screen showing their data carries this. */}
        <a className="text-[12px] text-fg-3 no-underline whitespace-nowrap hover:text-fg max-phone:order-3 max-phone:basis-full" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          Data by CoinGecko API
        </a>
        {/* Signed in, the theme switch lives in the wallet menu. */}
        {!authenticated && <ThemeToggle />}
        {!authenticated && (
          <button type="button" className={cx(btn('solid', 'sm'), 'max-phone:ml-auto')} onClick={connect} disabled={!ready}>
            Sign in
          </button>
        )}
        {/* Until Privy has created the Tape wallet, the chip reads "Account". */}
        {authenticated && <WalletMenu wallet={wallet} onOpenProfile={onOpenProfile} profileOpen={profileOpen} />}
      </div>
    </header>
  )
}

/**
 * The section switch: a soft track with a raised pill that slides to the chosen section, so the
 * move from one to the next is visible. Hover tints the label; a press dips it slightly.
 */
function NavSwitch({ section, onNavigate }: { section: Section | null; onNavigate: (s: Section) => void }) {
  const track = useRef<HTMLElement>(null)
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null)
  // The first placement doesn't animate; later moves slide.
  const [placed, setPlaced] = useState(false)

  useLayoutEffect(() => {
    const el = track.current
    if (!el) return
    const measure = () => {
      const btn = section ? el.querySelector<HTMLElement>(`[data-section="${section}"]`) : null
      setPill(btn ? { x: btn.offsetLeft, w: btn.offsetWidth } : null)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
  }, [section])

  useEffect(() => {
    if (pill && !placed) requestAnimationFrame(() => setPlaced(true))
  }, [pill, placed])

  return (
    <nav ref={track} className="relative flex items-center gap-[2px] p-1 rounded-full bg-surface-2 max-phone:order-2 max-phone:mr-auto" aria-label="Main">
      <span
        aria-hidden="true"
        className={cx(
          'absolute top-1 bottom-1 left-0 rounded-full bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.08),0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-hair',
          placed && 'transition-[transform,width,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
          pill ? 'opacity-100' : 'opacity-0',
        )}
        style={{ width: pill?.w ?? 0, transform: `translateX(${pill?.x ?? 0}px)` }}
      />
      {SECTIONS.map((s) => {
        const on = section === s.id
        return (
          <button
            key={s.id}
            type="button"
            data-section={s.id}
            className={cx(
              'relative z-[1] h-8 py-0 px-[14px] border-0 rounded-full bg-transparent [font:inherit] text-[14px] cursor-pointer whitespace-nowrap outline-none',
              'transition-[color,transform] duration-200 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              on ? 'text-fg font-medium' : 'text-fg-3 font-medium hover:text-fg-2',
            )}
            aria-current={on ? 'page' : undefined}
            onClick={() => onNavigate(s.id)}
          >
            {s.label}
          </button>
        )
      })}
    </nav>
  )
}

/** The user's Tape wallet as a button; its menu holds Profile, copy, explorer, the theme switch and Sign out. */
function WalletMenu({ wallet, onOpenProfile, profileOpen }: { wallet: string | null; onOpenProfile: () => void; profileOpen: boolean }) {
  const { logout } = usePrivy()
  const { theme, toggle } = useTheme()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  // Close on outside click or Escape; focus the first item when it opens.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className="relative max-phone:ml-auto" ref={root}>
      <button
        ref={button}
        type="button"
        className={cx(
          'inline-flex items-center gap-2 h-9 py-0 pl-1 pr-3 rounded-full border-0 text-[13px] font-medium text-fg tabular-nums cursor-pointer transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          profileOpen ? 'bg-surface-3' : 'bg-surface-2 hover:bg-surface-3 aria-expanded:bg-surface-3',
        )}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <TapeAvatar address={wallet} size={28} />
        {wallet ? shortAddr(wallet) : 'Account'}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={cx('text-fg-3 transition-transform duration-150', open && 'rotate-180')} aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" />
        </svg>
      </button>

      {open && (
        <div
          className="absolute top-[calc(100%+8px)] right-0 z-50 min-w-[240px] p-[6px] border border-hair-strong rounded-[6px] bg-surface [box-shadow:0_12px_32px_var(--shadow)] max-tablet:min-w-[min(260px,calc(100vw-32px))]"
          role="menu"
          aria-label="Account"
        >
          <div className="grid gap-[2px] pt-2 px-[10px] pb-[10px] border-b border-hair mb-[6px]">
            <span className="text-fg-2 text-[12px]">Tape wallet · Solana</span>
            {wallet ? (
              <code className="font-mono text-[12px] text-fg" title={wallet}>{shortAddr(wallet)}</code>
            ) : (
              <span className="text-[12px] text-fg-2">Setting up…</span>
            )}
          </div>
          <button
            type="button"
            role="menuitem"
            className={cx(menuItem, 'text-fg')}
            onClick={() => {
              close()
              onOpenProfile()
            }}
          >
            Profile
          </button>
          {wallet && (
            <>
              <button
                type="button"
                role="menuitem"
                className={cx(menuItem, 'text-fg')}
                onClick={async () => {
                  await navigator.clipboard.writeText(wallet)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1200)
                }}
              >
                {copied ? 'Copied ✓' : 'Copy address'}
              </button>
              <a
                role="menuitem"
                className={cx(menuItem, 'text-fg')}
                href={`https://solscan.io/account/${wallet}`}
                target="_blank"
                rel="noreferrer"
                onClick={close}
              >
                View on Solscan ↗
              </a>
            </>
          )}
          <button type="button" role="menuitem" className={cx(menuItem, 'gap-2 text-fg')} onClick={toggle}>
            {theme === 'dark' ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <div className="h-px my-[6px] bg-hair" role="separator" />
          <button
            type="button"
            role="menuitem"
            className={cx(menuItem, 'text-danger-text')}
            onClick={async () => {
              close()
              await logout()
              queryClient.clear()
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
