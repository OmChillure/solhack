import { usePrivy } from '@privy-io/react-auth'
import { useEffect, useRef, useState } from 'react'
import { useConnect } from '../hooks/useConnect'
import { ThemeToggle } from '../../components/ThemeToggle'
import { shortAddr } from '../lib/format'
import { queryClient } from '../providers/queryClient'
import { btn, cx } from './ui/styles'

const menuItem =
  'flex items-center w-full h-[34px] py-0 px-[10px] border-0 rounded-[6px] bg-transparent [font:inherit] text-[14px] text-left no-underline cursor-pointer hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none'

export function Topbar({
  wallet,
  onOpenProfile,
  profileOpen = false,
}: {
  wallet: string | null
  onOpenProfile: () => void
  profileOpen?: boolean
}) {
  const { ready, authenticated, connect } = useConnect()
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
        <span className="font-wordmark font-extrabold [font-synthesis:none] text-tape-ink tracking-[-0.02em] normal-case leading-none whitespace-nowrap text-[24px]">tape.</span>
      </a>
      <div className="flex items-center gap-3 ml-auto max-phone:contents">
        {/* Hackathon rule + CoinGecko API terms: every screen showing their data carries this. */}
        <a className="text-[14px] text-fg-2 no-underline whitespace-nowrap hover:text-fg max-phone:order-3 max-phone:basis-full max-phone:text-[13.5px]" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          Data by CoinGecko API
        </a>
        <ThemeToggle />
        {!authenticated && (
          <button type="button" className={cx(btn('solid', 'sm'), 'max-phone:ml-auto')} onClick={connect} disabled={!ready}>
            Connect wallet
          </button>
        )}
        {authenticated && wallet && <WalletMenu wallet={wallet} onOpenProfile={onOpenProfile} profileOpen={profileOpen} />}
      </div>
    </header>
  )
}

/** The signed-in wallet as a button; its menu holds Profile, copy, explorer and Sign out. */
function WalletMenu({ wallet, onOpenProfile, profileOpen }: { wallet: string; onOpenProfile: () => void; profileOpen: boolean }) {
  const { logout } = usePrivy()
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
          'inline-flex items-center gap-2 h-8 py-0 pr-[10px] pl-3 rounded-[6px] border font-mono text-[12px] text-inherit cursor-pointer',
          profileOpen ? 'border-hair-strong bg-surface-2' : 'border-hair bg-transparent hover:border-hair-strong hover:bg-surface-2 aria-expanded:border-hair-strong aria-expanded:bg-surface-2',
        )}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <i className="w-[7px] h-[7px] rounded-[50%] bg-good" aria-hidden="true" />
        {shortAddr(wallet)}
        <span className="text-[10px] opacity-70" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div
          className="absolute top-[calc(100%+8px)] right-0 z-50 min-w-[240px] p-[6px] border border-hair-strong rounded-[6px] bg-surface [box-shadow:0_12px_32px_var(--shadow)] max-tablet:min-w-[min(260px,calc(100vw-32px))]"
          role="menu"
          aria-label="Wallet"
        >
          <div className="grid gap-[2px] pt-2 px-[10px] pb-[10px] border-b border-hair mb-[6px]">
            <span className="text-fg-2 text-[12px]">Signed in · Solana</span>
            <code className="font-mono text-[12px] text-fg" title={wallet}>{shortAddr(wallet)}</code>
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
