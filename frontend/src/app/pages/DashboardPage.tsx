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
import { PortfolioView } from '../features/portfolio/PortfolioView'
import { DEMO_ON } from '../features/portfolio/demo'
import { ProfileView } from '../features/profile/ProfileView'
import { WatchlistView } from '../features/watchlist/WatchlistView'
import { useMergeLocalWatchlist, useSessionSync, useWatchlist } from '../hooks/queries'
import { useConnect } from '../hooks/useConnect'
import { useTapeWallet } from '../hooks/useTapeWallet'
import { useUrlState } from '../hooks/useUrlState'
import { cx } from '../components/ui/styles'

/** Every page the top nav or the wallet chip opens. Funds is the default. */
const VIEWS = ['funds', 'assets', 'portfolio', 'tools', 'profile'] as const
type View = (typeof VIEWS)[number]

const chip = (on: boolean) =>
  cx(
    'inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-[13px] font-medium cursor-pointer whitespace-nowrap',
    on ? 'border-transparent bg-surface-3 text-fg' : 'border-hair-strong bg-transparent text-fg-2 hover:text-fg',
  )

export function DashboardPage() {
  const { authenticated, connect } = useConnect()
  const watchlist = useWatchlist()
  const session = useSessionSync(authenticated)
  useMergeLocalWatchlist(authenticated && session.isSuccess)
  const [params, setParams] = useUrlState()

  const raw = params.get('view')
  // Old links: ?view=watchlist is now the Watchlist filter on Assets.
  const view: View = raw === 'watchlist' ? 'assets' : (VIEWS.find((v) => v === raw) ?? 'funds')
  const starredOnly = view === 'assets' && (raw === 'watchlist' || params.get('list') === 'watchlist')
  const navigate = useCallback(
    (s: Section) => setParams({ view: s, list: null, open: null, from: null }, true),
    [setParams],
  )
  // open = "rwa:tesla" | "coin:tesla-xstock" | "fund:ark-innovation"
  const open = params.get('open')
  const [openKind, ...rest] = open?.split(':') ?? []
  const openId = rest.join(':')

  // `from` remembers the page an asset was opened from (a fund), so Back returns there.
  const openAsset = useCallback(
    (kind: 'rwa' | 'coin' | 'fund', id: string, from: string | null = null) => setParams({ open: `${kind}:${id}`, from }, true),
    [setParams],
  )
  const from = params.get('from')
  const close = useCallback(() => setParams({ open: from, from: null }), [setParams, from])
  const assetOpen = !!open && !!openId
  // An open fund belongs to Funds, an open stock or token to Assets (unless it was opened from a fund).
  const section: Section | null = assetOpen
    ? openKind === 'fund' || from?.startsWith('fund:') ? 'funds' : 'assets'
    : view === 'profile' ? null : view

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
    (v: 'funds' | 'assets', list: 'watchlist' | null = null) => setParams({ view: v, list, open: null, from: null }),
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
        bg: '#131417',
        dot: '#b4b4ba',
      },
      {
        id: 'watchlist',
        title: 'Keep a watchlist',
        sub: 'Star any stock or token to follow its price. Sign in to keep your list on every device.',
        cta: authenticated
          ? { label: 'Open your watchlist', onClick: () => goTo('assets', 'watchlist') }
          : { label: 'Sign in', onClick: connect },
        words: ['Microsoft', 'Amazon', 'Coinbase', 'Silver', 'Meta'],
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
        section={section}
        onNavigate={navigate}
        onOpenProfile={() => setParams({ view: 'profile', open: null, from: null })}
        profileOpen={view === 'profile'}
      />

      {!assetOpen && (view === 'funds' || view === 'assets') && (
        <div className="mt-6">
          <Announcements slides={slides} />
        </div>
      )}

      <main className={cx('grid gap-5 [&>[data-note]]:m-0', assetOpen || (view !== 'funds' && view !== 'assets') ? 'pt-7 max-tablet:pt-5' : 'pt-5')}>
        <ConnectError />
        {authenticated && session.isError && <ErrorNote error={session.error} what="Your account" onRetry={() => session.refetch()} />}

        {assetOpen ? (
          <div className="grid gap-[18px] animate-fade">
            {/* Funds are public, like the asset list; asset pages need a wallet. */}
            {openKind === 'fund' ? (
              <FundDetail key={openId} slug={openId} onBack={close} onOpenStock={(id) => openAsset('rwa', id, open)} />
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
                <div className="flex gap-2" role="group" aria-label="Show">
                  <button type="button" className={chip(!starredOnly)} aria-pressed={!starredOnly} onClick={() => setParams({ view: 'assets', list: null })}>
                    All assets
                  </button>
                  <button type="button" className={chip(starredOnly)} aria-pressed={starredOnly} onClick={() => setParams({ view: 'assets', list: 'watchlist' })}>
                    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" className={cx('stroke-[1.6] [stroke-linejoin:round]', starredOnly ? 'fill-current stroke-current' : 'fill-none stroke-current')}>
                      <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z" />
                    </svg>
                    Watchlist
                    {watchlist.data && <span className="tabular-nums opacity-70">{watchlist.data.items.length}</span>}
                  </button>
                </div>
                {starredOnly ? (
                  <WatchlistView onOpenRwa={(id) => openAsset('rwa', id)} onOpenCoin={(id) => openAsset('coin', id)} />
                ) : (
                  <>
                    <Highlights onOpen={(id) => openAsset('rwa', id)} />
                    <RwaTable onOpen={(id) => openAsset('rwa', id)} />
                  </>
                )}
              </>
            )}
            {view === 'funds' && <FundsView onOpen={(slug) => openAsset('fund', slug)} />}
            {view === 'profile' && (
              <ConnectGate what="your profile and wallets">
                <ProfileView onBack={() => setParams({ view: null })} />
              </ConnectGate>
            )}
            {view === 'portfolio' &&
              // The local demo (?demo=1) previews the page without signing in.
              (DEMO_ON ? (
                <PortfolioView onOpenCoin={(id) => openAsset('coin', id)} onOpenFund={(slug) => openAsset('fund', slug)} />
              ) : (
                <ConnectGate what="your portfolio">
                  <PortfolioView onOpenCoin={(id) => openAsset('coin', id)} onOpenFund={(slug) => openAsset('fund', slug)} />
                </ConnectGate>
              ))}
            {view === 'tools' && (
              <ConnectGate what="cross-chain transfers">
                <BridgeTool />
              </ConnectGate>
            )}
          </>
        )}
      </main>

    </div>
  )
}
