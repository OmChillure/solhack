import { usePrivy } from '@privy-io/react-auth'
import { useCallback } from 'react'
import { Topbar } from '../components/Topbar'
import { Attribution } from '../components/ui/bits'
import { Drawer } from '../components/ui/Drawer'
import { ErrorNote } from '../components/ui/ErrorNote'
import { PoolsView } from '../features/onchain/PoolsView'
import { SolanaTokenPanel } from '../features/onchain/SolanaTokenPanel'
import { Overview } from '../features/rwa/Overview'
import { RwaDetail } from '../features/rwa/RwaDetail'
import { RwaTable } from '../features/rwa/RwaTable'
import { CoinDetail } from '../features/tokens/CoinDetail'
import { TokensView } from '../features/tokens/TokensView'
import { WatchlistView } from '../features/watchlist/WatchlistView'
import { useSessionSync } from '../hooks/queries'
import { useUrlState } from '../hooks/useUrlState'

const VIEWS = [
  { id: 'assets', label: 'Assets' },
  { id: 'tokens', label: 'Tokens by issuer' },
  { id: 'pools', label: 'Solana pools' },
  { id: 'watchlist', label: 'Watchlist' },
] as const
type View = (typeof VIEWS)[number]['id']

export function DashboardPage() {
  const { user } = usePrivy()
  const session = useSessionSync(true)
  const [params, setParams] = useUrlState()

  const view = (VIEWS.find((v) => v.id === params.get('view'))?.id ?? 'assets') as View
  // open = "rwa:tesla" | "coin:tesla-xstock" | "mint:<address>"
  const open = params.get('open')
  const [openKind, ...rest] = open?.split(':') ?? []
  const openId = rest.join(':')

  const openAsset = useCallback((kind: 'rwa' | 'coin' | 'mint', id: string) => setParams({ open: `${kind}:${id}` }, true), [setParams])
  const close = useCallback(() => setParams({ open: null }), [setParams])

  const privyWallet = user?.linkedAccounts.find((a) => a.type === 'wallet' && 'chainType' in a && a.chainType === 'solana')
  const wallet = session.data?.wallets[0] ?? (privyWallet && 'address' in privyWallet ? privyWallet.address : null)

  return (
    <div className="shell">
      <Topbar wallet={wallet} onOpenRwa={(id) => openAsset('rwa', id)} onOpenCoin={(id) => openAsset('coin', id)} />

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

      <main className="content">
        {session.isError && <ErrorNote error={session.error} what="Your account" onRetry={() => session.refetch()} />}

        {view === 'assets' && (
          <>
            <Overview />
            <RwaTable onOpen={(id) => openAsset('rwa', id)} />
          </>
        )}
        {view === 'tokens' && <TokensView onOpen={(id) => openAsset('coin', id)} />}
        {view === 'pools' && <PoolsView onOpenToken={(mint) => openAsset('mint', mint)} />}
        {view === 'watchlist' && <WatchlistView onOpenRwa={(id) => openAsset('rwa', id)} onOpenCoin={(id) => openAsset('coin', id)} />}
      </main>

      <footer className="foot">
        <Attribution />
        <span className="muted small">Prices are informational, not investment advice.</span>
      </footer>

      <Drawer open={!!open && !!openId} onClose={close} title="Asset details">
        {openKind === 'rwa' && <RwaDetail key={openId} id={openId} />}
        {openKind === 'coin' && <CoinDetail key={openId} id={openId} />}
        {openKind === 'mint' && (
          <article className="detail">
            <header className="detail__head">
              <div>
                <h2>Solana token</h2>
              </div>
            </header>
            <SolanaTokenPanel key={openId} address={openId} />
          </article>
        )}
      </Drawer>
    </div>
  )
}
