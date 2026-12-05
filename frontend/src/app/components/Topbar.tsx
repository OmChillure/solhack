import { usePrivy } from '@privy-io/react-auth'
import { shortAddr } from '../lib/format'
import { queryClient } from '../providers/queryClient'
import { CopyButton } from './ui/bits'

export function Topbar({
  wallet,
  onOpenProfile,
  profileOpen = false,
}: {
  wallet: string | null
  onOpenProfile: () => void
  profileOpen?: boolean
}) {
  const { logout } = usePrivy()
  return (
    <header className="topbar">
      <a className="topbar__brand" href="/">
        <span className="brand-mark" aria-hidden="true" />
        Umbra
      </a>
      <div className="topbar__right">
        {wallet && (
          <span className={`wallet wallet--btn${profileOpen ? ' is-on' : ''}`}>
            <button
              type="button"
              className="wallet__open"
              onClick={onOpenProfile}
              title="Open your profile"
              aria-current={profileOpen ? 'page' : undefined}
            >
              <i className="wallet__dot" aria-hidden="true" />
              {shortAddr(wallet)}
            </button>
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
