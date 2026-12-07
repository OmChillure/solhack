import { useCallback, useEffect, useMemo } from 'react'
import { ConnectError, ConnectGate } from '../components/ConnectGate'
import { Topbar, type Section } from '../components/Topbar'
import { ErrorNote } from '../components/ui/ErrorNote'
import { RwaDetail } from '../features/rwa/RwaDetail'
import { RwaTable } from '../features/rwa/RwaTable'
import { CoinDetail } from '../features/tokens/CoinDetail'
import { Announcements, type Announcement } from '../features/home/Announcements'
import { FundDetail } from '../features/funds/FundDetail'
import { FundsView } from '../features/funds/FundsView'
import { BridgeTool } from '../features/tools/BridgeTool'
import { Highlights } from '../features/home/Highlights'
import { ProfileView } from '../features/profile/ProfileView'
import { WatchlistView } from '../features/watchlist/WatchlistView'
import { useMergeLocalWatchlist, useSessionSync, useWatchlist } from '../hooks/queries'
import { useConnect } from '../hooks/useConnect'
import { useTapeWallet } from '../hooks/useTapeWallet'
import { useUrlState } from '../hooks/useUrlState'
import { cx, panel } from '../components/ui/styles'

/** Explore's tabs. `locked`: needs a connected wallet. Funds is the default. */
const VIEWS = [
  { id: 'funds', label: 'Funds', locked: false },
  { id: 'assets', label: 'Assets', locked: false },
  { id: 'watchlist', label: 'Watchlist', locked: false },
] as const
type Tab = (typeof VIEWS)[number]['id']
/** Not tabs: Portfolio and Tools open from the top nav, Profile from the wallet chip. */
type Page = 'profile' | 'portfolio' | 'tools'
type View = Tab | Page
const PAGES: readonly Page[] = ['profile', 'portfolio', 'tools']

export function DashboardPage() {
  const { authenticated, connect } = useConnect()
  const watchlist = useWatchlist()
  const session = useSessionSync(authenticated)
  useMergeLocalWatchlist(authenticated && session.isSuccess)
  const [params, setParams] = useUrlState()

  const raw = params.get('view')
  const view: View = PAGES.find((p) => p === raw) ?? VIEWS.find((v) => v.id === raw)?.id ?? 'funds'
  const isTab = !PAGES.includes(view as Page)
  const section: Section | null = view === 'portfolio' ? 'portfolio' : view === 'tools' ? 'tools' : view === 'profile' ? null : 'explore'
  const navigate = useCallback(
    (s: Section) => setParams({ view: s === 'explore' ? 'funds' : s, open: null }, true),
    [setParams],
  )
  // open = "rwa:tesla" | "coin:tesla-xstock" | "fund:ark-innovation"
  const open = params.get('open')
  const [openKind, ...rest] = open?.split(':') ?? []
  const openId = rest.join(':')

  const openAsset = useCallback((kind: 'rwa' | 'coin' | 'fund', id: string) => setParams({ open: `${kind}:${id}` }, true), [setParams])
  const close = useCallback(() => setParams({ open: null }), [setParams])
  const assetOpen = !!open && !!openId

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [open])

  // The user's Tape wallet (Privy embedded), not the wallet, Google or X account used to sign in.
  const tapeWallet = useTapeWallet()
  const wallet = authenticated ? (tapeWallet?.address ?? null) : null
  // Privy may create the wallet after the first sync: sync again so the server records its address.
  const refetchSession = session.refetch
  const recorded = session.data?.user.walletAddress
  useEffect(() => {
    if (wallet && session.isSuccess && recorded !== wallet) refetchSession()
  }, [wallet, recorded, session.isSuccess, refetchSession])

  const goTo = useCallback(
    (v: Tab) => {
      setParams({ view: v, open: null })
      document.getElementById('dashboard-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    [setParams],
  )
  const slides = useMemo<Announcement[]>(
    () => [
      {
        id: 'one-table',
        title: 'Every tokenized stock, one table',
        sub: 'The same share from every issuer and chain, side by side, with the one that gets you the most marked.',
        cta: { label: 'Browse assets', onClick: () => goTo('assets') },
        words: ['Tesla', 'NVIDIA', 'Apple', 'S&P 500', 'Gold', 'Nasdaq 100'],
        bg: '#0a0a0b',
        dot: '#3ccf55',
      },
      {
        id: 'funds',
        title: 'Invest like the smart money',
        sub: 'Tape Funds copy real funds (the S&P 500, ARK, BlackRock, sector ETFs) in tokenized stocks on Solana, rebuilt every day.',
        cta: { label: 'See funds', onClick: () => goTo('funds') },
        words: ['S&P 500 Top 50', 'ARK Innovation', 'Semiconductors', 'Tech Leaders', 'Momentum', 'ARK Fintech'],
        bg: '#15120a',
        dot: '#c9a227',
      },
      {
        id: 'risk',
        title: 'Check a token before you buy',
        sub: 'Holders, mint and freeze authority, honeypot flags and liquidity for every token.',
        cta: authenticated
          ? { label: 'Open your watchlist', onClick: () => goTo('watchlist') }
          : { label: 'Sign in', onClick: connect },
        words: ['Holders', 'Mint authority', 'Liquidity', 'Honeypot', 'Freeze authority'],
        bg: '#0b1220',
        dot: '#5b8def',
      },
    ],
    [authenticated, connect, goTo],
  )

  return (
    <div className="w-full max-w-[1600px] min-h-screen mx-auto px-[clamp(16px,2.5vw,40px)] pb-10">
      <Topbar
        wallet={wallet}
        section={assetOpen ? 'explore' : section}
        onNavigate={navigate}
        onOpenProfile={() => setParams({ view: 'profile', open: null })}
        profileOpen={view === 'profile'}
      />

      {!assetOpen && isTab && (
        <div className="grid gap-5 mt-6">
          <Announcements slides={slides} />
          {/* Tabs: no scroll box here, so the active underline can't add a scrollbar. */}
          <nav id="dashboard-tabs" className="flex flex-wrap gap-1 mt-2 border-b border-hair scroll-mt-20" aria-label="Dashboard sections">
            {VIEWS.map((v) => {
              const on = view === v.id
              const count = v.id === 'watchlist' ? watchlist.data?.items.length : undefined
              return (
                <button
                  key={v.id}
                  type="button"
                  className={cx(
                    'relative inline-flex items-center gap-2 h-12 py-0 px-[14px] border-0 bg-transparent cursor-pointer whitespace-nowrap text-[15px] hover:text-fg max-phone:px-[10px]',
                    on
                      ? "text-fg font-medium after:content-[''] after:absolute after:left-[10px] after:right-[10px] after:-bottom-px after:h-[2px] after:rounded-[2px] after:bg-fg"
                      : 'text-fg-2',
                  )}
                  aria-current={on ? 'page' : undefined}
                  onClick={() => setParams({ view: v.id })}
                >
                  {v.label}
                  {count != null && (
                    <span className="py-px px-[7px] rounded-full bg-surface-3 text-fg-2 text-[11px] font-medium tabular-nums">{count}</span>
                  )}
                  {v.locked && !authenticated && (
                    <svg
                      className="inline-block fill-none stroke-current stroke-[1.8] [stroke-linecap:round] opacity-60"
                      viewBox="0 0 24 24"
                      width="12"
                      height="12"
                      aria-label="(sign in)"
                      role="img"
                    >
                      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
                      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
                    </svg>
                  )}
                </button>
              )
            })}
          </nav>
        </div>
      )}

      {/* Asset pages and the non-tab pages have no tabs; their Back button sits beside the heading. */}
      <main className={cx('grid gap-5 [&>[data-note]]:m-0', assetOpen || !isTab ? 'pt-7 max-tablet:pt-5' : 'pt-5')}>
        <ConnectError />
        {authenticated && session.isError && <ErrorNote error={session.error} what="Your account" onRetry={() => session.refetch()} />}

        {assetOpen ? (
          <div className="grid gap-[18px] animate-fade">
            {/* Funds are public, like the asset list; asset pages need a wallet. */}
            {openKind === 'fund' ? (
              <FundDetail key={openId} slug={openId} onBack={close} />
            ) : (
              <ConnectGate what="this asset's prices, issuers and risk">
                {openKind === 'rwa' && <RwaDetail key={openId} id={openId} onBack={close} />}
                {openKind === 'coin' && <CoinDetail key={openId} id={openId} onBack={close} />}
              </ConnectGate>
            )}
          </div>
        ) : (
          <>
            {view === 'assets' && (
              <>
                <Highlights onOpen={(id) => openAsset('rwa', id)} />
                <RwaTable onOpen={(id) => openAsset('rwa', id)} />
              </>
            )}
            {view === 'funds' && <FundsView onOpen={(slug) => openAsset('fund', slug)} />}
            {view === 'profile' && (
              <ConnectGate what="your profile and wallets">
                <ProfileView onBack={() => setParams({ view: null })} />
              </ConnectGate>
            )}
            {view === 'portfolio' && (
              <ConnectGate what="your portfolio">
                <ComingSoon title="Portfolio" sub="Your holdings across wallets and chains, in one place." />
              </ConnectGate>
            )}
            {view === 'tools' && (
              <ConnectGate what="cross-chain transfers">
                <BridgeTool />
              </ConnectGate>
            )}
            {view === 'watchlist' && (
              <WatchlistView onOpenRwa={(id) => openAsset('rwa', id)} onOpenCoin={(id) => openAsset('coin', id)} />
            )}
          </>
        )}
      </main>

    </div>
  )
}

/** Placeholder for top-nav sections that are not built yet. */
function ComingSoon({ title, sub }: { title: string; sub: string }) {
  return (
    <section className={cx(panel, 'grid justify-items-center gap-2 py-16 text-center animate-fade')}>
      <h1 className="text-[22px] tracking-[-0.02em]">{title}</h1>
      <p className="m-0 text-fg-2">{sub}</p>
      <span className="justify-self-center mt-2 py-px px-[9px] rounded-full bg-[rgba(201,162,39,0.14)] text-accent-text text-[12px] font-medium">Soon</span>
    </section>
  )
}
