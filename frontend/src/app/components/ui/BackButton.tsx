import { backBtn } from './styles'

/** Sits at the right end of a page heading (asset pages, profile). */
export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={backBtn} onClick={onClick}>
      ← Back
    </button>
  )
}
