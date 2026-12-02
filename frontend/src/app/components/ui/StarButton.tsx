import { useToggleWatch, useWatchlist } from '../../hooks/queries'
import type { WatchKind } from '../../types'

/** Watchlist toggle backed by Supabase (optimistic). */
export function StarButton({ kind, assetId, label }: { kind: WatchKind; assetId: string; label: string }) {
  const { data } = useWatchlist()
  const toggle = useToggleWatch()
  const on = !!data?.items.some((i) => i.kind === kind && i.assetId === assetId)
  return (
    <button
      type="button"
      className={`star${on ? ' is-on' : ''}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${label} from watchlist` : `Add ${label} to watchlist`}
      title={on ? 'Remove from watchlist' : 'Add to watchlist'}
      onClick={(e) => {
        e.stopPropagation()
        toggle.mutate({ kind, assetId, label, on: !on })
      }}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z" />
      </svg>
    </button>
  )
}
