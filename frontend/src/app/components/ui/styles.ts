/**
 * Shared Tailwind class strings for the dashboard: one place for the pieces used on more than
 * one screen (buttons, inputs, panels, tables, badges, skeletons). Single-use styles live on the
 * element itself.
 *
 * Colours are the theme roles from src/app/tailwind.css (bg-surface, text-fg-2, border-hair…),
 * which flip between light and dark. Breakpoints: max-narrow ≤1000px, max-tablet ≤720px,
 * max-phone ≤560px.
 */

/** Join class names, skipping falsy ones. */
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

// ── text helpers ──
export const muted = 'text-fg-2'
export const small = 'text-[12px]'
export const strong = 'font-semibold'
export const num = 'text-right tabular-nums whitespace-nowrap'
export const srOnly = 'absolute w-px h-px overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap'

// ── buttons ──
const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-[6px] border cursor-pointer font-medium no-underline transition-[background,border-color,color] duration-200 ease-[ease] disabled:opacity-50 disabled:cursor-default'
const btnSize = { md: 'h-[38px] py-0 px-4', sm: 'h-8 py-0 px-3 text-[13px]' } as const
const btnKind = {
  solid: 'bg-fg text-on-text border-fg hover:bg-accent-hi hover:border-accent-hi',
  ghost: 'bg-transparent border-hair-strong hover:bg-surface-2',
} as const
export const btn = (kind: keyof typeof btnKind, size: keyof typeof btnSize = 'md') => cx(btnBase, btnSize[size], btnKind[kind])

export const miniBtn =
  'h-6 py-0 px-2 rounded-[6px] border border-hair bg-surface-2 text-[11px] text-fg-2 cursor-pointer hover:text-fg hover:border-hair-strong disabled:opacity-[0.45] disabled:cursor-not-allowed'

export const linkish = 'bg-transparent border-0 p-0 text-accent-text cursor-pointer no-underline text-[12px] hover:underline'

export const backBtn =
  'flex-none ml-auto h-8 py-0 px-3 rounded-[6px] border border-hair bg-transparent text-fg-2 [font:inherit] text-[13px] cursor-pointer hover:text-fg hover:border-hair-strong'

// ── inputs ──
const inputBase =
  'h-9 rounded-[6px] border border-hair bg-surface text-fg [font:inherit] placeholder:text-fg-3 focus:border-hair-strong focus:outline-none'
/** A text box with no minimum width; `input` is the standard 220px-minimum one. */
export const field = cx(inputBase, 'py-0 px-3')
export const input = cx(field, 'min-w-[220px]')
/** Native <select> with our own caret (see CARET). */
export const select = cx(
  inputBase,
  'min-w-0 pl-3 pr-[30px] cursor-pointer appearance-none bg-no-repeat bg-position-[right_12px_center] [&_option]:bg-surface-2 [&_option]:text-fg',
)
export const CARET = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none' stroke='%23a1a1aa' stroke-width='1.5'%3E%3Cpath d='M1 1l4 4 4-4'/%3E%3C/svg%3E\")",
}

// ── segmented control ──
export const seg = 'inline-flex max-w-full overflow-x-auto p-[3px] rounded-[6px] border border-hair bg-surface'
export const segBtn = (on: boolean) =>
  cx(
    'h-7 py-0 px-3 border-0 rounded-[6px] cursor-pointer text-[13px]',
    on ? 'bg-surface-3 text-fg [box-shadow:inset_0_0_0_1px_var(--hair-strong)]' : 'bg-transparent text-fg-2 hover:text-fg',
  )

/** Underline tabs: chart ranges and other light switches (same as the fund page). */
export const tabs = 'flex gap-5'
export const tabBtn = (on: boolean) =>
  cx(
    'h-8 px-0 border-0 border-b-2 bg-transparent text-[14px] font-medium cursor-pointer transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    on ? 'border-fg text-fg font-semibold' : 'border-transparent text-fg-3 hover:text-fg',
  )

/** Buy/Sell: two square buttons, the picked one green or red. */
export const sideBtn = (side: 'buy' | 'sell', on: boolean) =>
  cx(
    'h-10 rounded-[10px] border-0 text-[14px] font-medium cursor-pointer transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    !on ? 'bg-surface-2 text-fg-3 hover:text-fg' : side === 'buy' ? 'bg-good text-white font-semibold' : 'bg-bad text-white font-semibold',
  )

// ── surfaces ──
export const panel = 'rounded-[16px] border border-hair bg-surface py-[18px] px-5 min-w-0 max-tablet:p-4 [&_[data-note]]:m-0'
export const panelFlush = 'rounded-[16px] border border-hair bg-surface p-0 overflow-hidden min-w-0 max-tablet:p-4'
export const toolbar = 'flex flex-wrap items-center gap-3 py-[14px] px-4 border-b border-hair'
export const tiles = 'grid grid-cols-4 gap-3 max-narrow:grid-cols-2 max-phone:grid-cols-1'
export const sectionHead = 'flex justify-between items-center gap-3 flex-wrap [&_h3]:text-[15px] [&_h3]:font-semibold'
export const detailSection = 'grid gap-3 [&_h3]:text-[15px] [&_h3]:font-semibold'
/** Asset pages: notes sit flush, the mode switch hugs the left, its buttons are squarer. */
export const detail =
  'grid gap-5 [&_[data-note]]:m-0 [&>[role=radiogroup]]:justify-self-start [&>[role=radiogroup]_button]:rounded-[4px]'
export const detailHead =
  'flex flex-wrap items-center gap-[14px] [&>div]:min-w-0 [&_h2]:text-[22px] [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:[overflow-wrap:anywhere] [&_[aria-pressed]]:ml-1'
export const detailPrice = 'flex flex-wrap items-baseline gap-3'
export const bigPrice = 'text-[34px] font-semibold tracking-[-0.02em] tabular-nums'

// ── notes ──
/** `data-note` lets panels and asset pages set these flush (margin 0). */
export const note = (kind?: 'plan' | 'error') =>
  cx(
    'm-[12px_16px] py-3 px-[14px] rounded-[10px] text-[13px] leading-normal',
    kind === 'plan' && 'border border-[rgba(61,123,240,0.35)] bg-[rgba(61,123,240,0.07)]',
    kind === 'error' && 'border border-[rgba(220,60,61,0.4)] bg-[rgba(220,60,61,0.08)]',
  )

// ── skeletons ──
const shimmer =
  'block rounded-[6px] bg-[linear-gradient(90deg,var(--surface-2)_0%,var(--surface-3)_50%,var(--surface-2)_100%)] bg-size-[200%_100%] animate-shimmer motion-reduce:animate-none'
export const skel = cx(shimmer, 'h-3')
export const skelLg = cx(shimmer, 'h-6 w-[70%]')
export const skelBlock = (size: 'md' | 'sm' | 'tall' = 'md') =>
  cx(shimmer, 'rounded-[10px]', size === 'md' ? 'h-[220px]' : size === 'sm' ? 'h-[90px]' : 'h-[70vh]')

// ── tables ──
/** Header cells and body cells are styled from the table; a numeric header adds `thNum`. */
const tblBase =
  'w-full border-collapse text-[13px] [&_th]:sticky [&_th]:top-0 [&_th]:text-left [&_th]:font-medium [&_th]:text-[12px] [&_th]:text-fg-3 [&_th]:bg-surface [&_th]:border-b [&_th]:border-hair [&_th]:whitespace-nowrap [&_td]:border-b [&_td]:border-hair [&_td]:align-middle [&_tbody_tr:last-child_td]:border-b-0'
export const tbl = (opts: { click?: boolean; compact?: boolean } = {}) =>
  cx(
    tblBase,
    opts.compact ? '[&_th]:py-2 [&_th]:px-[10px] [&_td]:py-2 [&_td]:px-[10px]' : '[&_th]:py-[10px] [&_th]:px-3 [&_td]:py-[10px] [&_td]:px-3',
    opts.click && '[&_tbody_tr]:cursor-pointer [&_tbody_tr:hover]:bg-surface-2',
  )
export const thNum = 'text-right! tabular-nums'
export const tblWrap = 'overflow-x-auto'
export const colStar = 'w-10 pr-0!'
export const colRank = 'w-11'
export const colSpark = 'w-[130px]'
export const emptyCell = 'p-7! text-center text-fg-2'
export const tblFoot = 'flex items-center justify-between gap-3 py-3 px-4 border-t border-hair'

// ── assets in a row ──
export const asset = 'flex items-center gap-[10px] min-w-[180px]'
export const assetName = 'font-medium'
export const assetSub = 'flex items-center gap-[6px] text-[12px] text-fg-3'

// ── badges & chips ──
const badgeFill: Record<string, string> = {
  stock: 'bg-[color-mix(in_srgb,var(--series-1)_16%,transparent)] text-fg-2',
  etf: 'bg-[color-mix(in_srgb,var(--series-2)_16%,transparent)] text-fg-2',
  commodity: 'bg-[color-mix(in_srgb,var(--series-3)_18%,transparent)] text-fg-2',
  best: 'bg-[rgba(61,123,240,0.14)] text-accent-text',
  solana: 'bg-[color-mix(in_srgb,#9b7bff_16%,transparent)] text-sol-text',
  ethereum: 'bg-[color-mix(in_srgb,#8a92b2_18%,transparent)] text-eth-text',
}
/** A small filled pill: type, chain or "Most for your money". */
export const badge = (kind?: string) =>
  cx(
    'inline-block py-[2px] px-[7px] rounded-full text-[10px] font-medium uppercase tracking-[0.06em] whitespace-nowrap',
    (kind && badgeFill[kind]) || 'bg-surface-3 text-fg-2',
  )
export const chip = (sol = false) =>
  cx('py-[2px] px-2 rounded-[6px] text-[11px] whitespace-nowrap', sol ? 'text-sol-text bg-[rgba(153,69,255,0.16)]' : 'bg-surface-3 text-fg-2')
