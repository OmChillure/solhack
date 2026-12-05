import { usePrivy } from '@privy-io/react-auth'
import { useCallback, useEffect } from 'react'
import { Topbar } from '../components/Topbar'
import { Attribution } from '../components/ui/bits'
import { ErrorNote } from '../components/ui/ErrorNote'
import { Overview } from '../features/rwa/Overview'
import { RwaDetail } from '../features/rwa/RwaDetail'
import { RwaTable } from '../features/rwa/RwaTable'
import { CoinDetail } from '../features/tokens/CoinDetail'
import { TokensView } from '../features/tokens/TokensView'
import { ProfileView } from '../features/profile/ProfileView'
import { WatchlistView } from '../features/watchlist/WatchlistView'
import { useSessionSync } from '../hooks/queries'
import { useUrlState } from '../hooks/useUrlState'

const VIEWS = [
  { id: 'assets', label: 'Assets' },
  { id: 'tokens', label: 'Tokens by issuer' },
  { id: 'watchlist', label: 'Watchlist' },
] as const
/** Profile is not a tab: it opens from the wallet chip in the top bar. */
type View = (typeof VIEWS)[number]['id'] | 'profile'

export function DashboardPage() {
  const { user } = usePrivy()
  const session = useSessionSync(true)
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

  const privyWallet = user?.linkedAccounts.find((a) => a.type === 'wallet' && 'chainType' in a && a.chainType === 'solana')
  const wallet = session.data?.wallets[0] ?? (privyWallet && 'address' in privyWallet ? privyWallet.address : null)

  return (
    <div className="shell">
      <Topbar
        wallet={wallet}
        onOpenProfile={() => setParams({ view: 'profile', open: null })}
        profileOpen={view === 'profile'}
      />

      {!assetOpen && (
        <nav className="tabs" aria-label="Dashboard sections">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`tab${view === v.id ? ' is-on' : ''}`}
              aria-current={view === v.id ? 'page' : undefined}
              onClick={() => setParams({ view: v.id === 'assets' ? null : v.id })}
            >
              {v.label}
            </button>
          ))}
        </nav>
      )}

      <main className="content">
        {session.isError && <ErrorNote error={session.error} what="Your account" onRetry={() => session.refetch()} />}

        {assetOpen ? (
          <div className="asset-page">
            <button type="button" className="asset-page__back" onClick={close}>
              ← Back
            </button>
            {openKind === 'rwa' && <RwaDetail key={openId} id={openId} />}
            {openKind === 'coin' && <CoinDetail key={openId} id={openId} />}
          </div>
        ) : (
          <>
            {view === 'assets' && (
              <>
                <Overview />
                <RwaTable onOpen={(id) => openAsset('rwa', id)} />
              </>
            )}
            {view === 'tokens' && <TokensView onOpen={(id) => openAsset('coin', id)} />}
            {view === 'profile' && <ProfileView />}
            {view === 'watchlist' && <WatchlistView onOpenRwa={(id) => openAsset('rwa', id)} onOpenCoin={(id) => openAsset('coin', id)} />}
          </>
        )}
      </main>

      <footer className="foot">
        <Attribution />
        <span className="muted small">Prices are informational, not investment advice.</span>
      </footer>
    </div>
  )
}
