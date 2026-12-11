import type { IssuerId } from './api'

/** A 0–1 share as a percent; — when missing. */
export const pctOf = (w: number | null | undefined, digits = 1) =>
  w === null || w === undefined || !Number.isFinite(w) ? '—' : `${(w * 100).toFixed(digits)}%`

/** "2026-12-04" → "Dec 4". */
export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

export const ISSUER_LABEL: Record<IssuerId, string> = {
  xstocks: 'xStocks',
  backpack: 'Backpack Securities',
  securitize: 'Securitize',
  ondo: 'Ondo',
}
