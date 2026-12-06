import { panel } from '../../components/ui/styles'

/** Tape's own funds. None are listed yet: this is the place they will go. */
export function FundsView() {
  return (
    <section className={panel} aria-label="Funds">
      <div className="grid justify-items-center gap-3 py-16 text-center">
        <span className="grid place-items-center w-12 h-12 rounded-[12px] bg-surface-3 text-fg-2" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 3l9 4.5-9 4.5-9-4.5z M5.3 10.9L12 14.3l6.7-3.4L21 12l-9 4.5L3 12z M5.3 15.4L12 18.8l6.7-3.4L21 16.5 12 21l-9-4.5z" />
          </svg>
        </span>
        <h2 className="text-[18px] font-semibold">No funds yet</h2>
        <p className="max-w-[420px] text-fg-2">
          Tape Funds will be ready-made baskets of tokenized stocks, ETFs and gold. They will appear here once they launch.
        </p>
      </div>
    </section>
  )
}
