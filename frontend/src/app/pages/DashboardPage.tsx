import { usePrivy } from '@privy-io/react-auth'
import { useCallback, useEffect } from 'react'
import { ConnectError, ConnectGate } from '../components/ConnectGate'
import { Topbar } from '../components/Topbar'
import { ErrorNote } from '../components/ui/ErrorNote'
import { Overview } from '../features/rwa/Overview'
import { RwaDetail } from '../features/rwa/RwaDetail'
import { RwaTable } from '../features/rwa/RwaTable'
import { CoinDetail } from '../features/tokens/CoinDetail'
import { TokensView } from '../features/tokens/TokensView'
import { ProfileView } from '../features/profile/ProfileView'
import { WatchlistView } from '../features/watchlist/WatchlistView'
import { useSessionSync } from '../hooks/queries'
import { useConnect } from '../hooks/useConnect'
import { useUrlState } from '../hooks/useUrlState'
import { cx } from '../components/ui/styles'

/** `locked`: needs a connected wallet. Assets is the public view. */
const VIEWS = [
  { id: 'assets', label: 'Assets', locked: false },
  { id: 'tokens', label: 'Tokens by issuer', locked: true },
  { id: 'watchlist', label: 'Watchlist', locked: true },
] as const
/** Profile is not a tab: it opens from the wallet chip in the top bar. */
type View = (typeof VIEWS)[number]['id'] | 'profile'

export function DashboardPage() {
  const { user } = usePrivy()
  const { authenticated } = useConnect()
  const session = useSessionSync(authenticated)
  const [params, setParams] = useUrlState()

  const view: View = params.get('view') === 'profile' ? 'profile' : (VIEWS.find((v) => v.id === params.get('view'))?.id ?? 'assets')
  // open = "rwa:tesla" | "coin:tesla-xstock"
  const open = params.get('open')
  const [openKind, ...rest] = open?.split(':') ?? []
  const openId = rest.join(':')

  const openAsset = useCallback((kind: 'rwa' | 'coin', id: string) => setParams({ open: `${kind}:${id}` }, true), [setParams])
  const close = useCallback(() => setParams({ open: null }), [setParams])
  const assetOpen = !!open && !!openId

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [open])

  const privyWallet = !authenticated ? undefined : user?.linkedAccounts.find((a) => a.type === 'wallet' && 'chainType' in a && a.chainType === 'solana')
  const wallet = !authenticated ? null : session.data?.wallets.find((w) => w.chain === 'solana')?.address ?? (privyWallet && 'address' in privyWallet ? privyWallet.address : null)

  return (
    <div className="w-full max-w-[1440px] min-h-screen mx-auto px-[clamp(16px,2.5vw,40px)] pb-10">
      <Topbar
        wallet={wallet}
        onOpenProfile={() => setParams({ view: 'profile', open: null })}
        profileOpen={view === 'profile'}
      />

      {!assetOpen && view !== 'profile' && (
        <nav className="flex gap-1 mt-[18px] mb-5 border-b border-hair overflow-x-auto" aria-label="Dashboard sections">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={cx(
                'relative h-[42px] py-0 px-[14px] border-0 bg-transparent cursor-pointer whitespace-nowrap hover:text-fg max-phone:px-[10px]',
                view === v.id
                  ? "text-fg after:content-[''] after:absolute after:left-[10px] after:right-[10px] after:-bottom-px after:h-[2px] after:rounded-[2px] after:bg-accent"
                  : 'text-fg-2',
              )}
              aria-current={view === v.id ? 'page' : undefined}
              onClick={() => setParams({ view: v.id === 'assets' ? null : v.id })}
            >
              {v.label}
              {v.locked && !authenticated && (
                <svg
                  className="inline-block ml-[6px] align-[-1px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] opacity-60"
                  viewBox="0 0 24 24"
                  width="12"
                  height="12"
                  aria-label="(connect a wallet)"
                  role="img"
                >
                  <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
                  <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
                </svg>
              )}
            </button>
          ))}
        </nav>
      )}

      {/* Asset pages and the profile have no tabs; their Back button sits beside the heading. */}
      <main className={cx('grid gap-5 [&>[data-note]]:m-0', (assetOpen || view === 'profile') && 'pt-7 max-tablet:pt-5')}>
        <ConnectError />
        {authenticated && session.isError && <ErrorNote error={session.error} what="Your account" onRetry={() => session.refetch()} />}

        {assetOpen ? (
          <div className="grid gap-[18px] animate-fade">
            <ConnectGate what="this asset's prices, issuers and risk">
              {openKind === 'rwa' && <RwaDetail key={openId} id={openId} onBack={close} />}
              {openKind === 'coin' && <CoinDetail key={openId} id={openId} onBack={close} />}
            </ConnectGate>
          </div>
        ) : (
          <>
            {view === 'assets' && (
              <>
                <Overview />
                <RwaTable onOpen={(id) => openAsset('rwa', id)} />
              </>
            )}
            {view === 'tokens' && (
              <ConnectGate what="tokens by issuer">
                <TokensView onOpen={(id) => openAsset('coin', id)} />
              </ConnectGate>
            )}
            {view === 'profile' && (
              <ConnectGate what="your profile and wallets">
                <ProfileView onBack={() => setParams({ view: null })} />
              </ConnectGate>
            )}
            {view === 'watchlist' && (
              <ConnectGate what="your watchlist">
                <WatchlistView onOpenRwa={(id) => openAsset('rwa', id)} onOpenCoin={(id) => openAsset('coin', id)} />
              </ConnectGate>
            )}
          </>
        )}
      </main>

    </div>
  )
}
