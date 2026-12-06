import { ApiError } from '../../lib/api'
import { cx, linkish, note } from './styles'

/**
 * Explains a failed request in plain words. Plan-gated CoinGecko endpoints get
 * a specific note rather than a scary error.
 */
export function ErrorNote({ error, what, onRetry }: { error: unknown; what?: string; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null
  if (e?.planRequired) {
    return (
      <div data-note className={note('plan')} role="status">
        <b>Needs a higher CoinGecko plan.</b> {what ? `${what} comes` : 'This data comes'} from an endpoint your API key’s
        plan doesn’t include. The hackathon’s free Analyst plan unlocks it.
      </div>
    )
  }
  return (
    <div data-note className={note('error')} role="alert">
      <b>{what ? `Couldn’t load ${what.toLowerCase()}.` : 'Couldn’t load this.'}</b>{' '}
      {e?.message ?? (error instanceof Error ? error.message : 'Unknown error')}
      {onRetry && (
        <button type="button" className={cx(linkish, 'ml-2')} onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}
