import { useToggleWatch, useWatchlist } from '../../hooks/queries'
import { useConnect } from '../../hooks/useConnect'
import type { WatchKind } from '../../types'
import { cx } from './styles'

/** Watchlist toggle backed by Supabase (optimistic). */
export function StarButton({ kind, assetId, label }: { kind: WatchKind; assetId: string; label: string }) {
  const { authenticated, connect } = useConnect()
  const { data } = useWatchlist()
  const toggle = useToggleWatch()
  const on = !!data?.items.some((i) => i.kind === kind && i.assetId === assetId)
  return (
    <button
      type="button"
      className="group grid place-items-center w-7 h-7 border-0 rounded-[6px] bg-transparent cursor-pointer"
      aria-pressed={on}
      aria-label={on ? `Remove ${label} from watchlist` : `Add ${label} to watchlist`}
      title={!authenticated ? 'Connect a wallet to use your watchlist' : on ? 'Remove from watchlist' : 'Add to watchlist'}
      onClick={(e) => {
        e.stopPropagation()
        if (!authenticated) return connect()
        toggle.mutate({ kind, assetId, label, on: !on })
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        aria-hidden="true"
        className={cx('stroke-[1.5] [stroke-linejoin:round]', on ? 'fill-accent stroke-accent' : 'fill-none stroke-fg-3 group-hover:stroke-fg')}
      >
        <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z" />
      </svg>
    </button>
  )
}
