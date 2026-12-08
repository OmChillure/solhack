/**
 * Tape's mark: a roll of tape seen from the side. One true circle with a core; the tape starts on
 * the circle and stops short of the loose end, which drops down the left and flicks out.
 * Sized by font-size (1em tall) so it sits beside the "tape." wordmark at any size.
 */
export function TapeMark({ color = '#3d3e43', className }: { color?: string; className?: string }) {
  return (
    <svg
      viewBox="10.25 15.25 74.5 69.5"
      className={className}
      style={{ height: '1em', width: '1.072em', flex: 'none', display: 'block' }}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke={color} strokeWidth="8.5" strokeLinecap="round">
        <circle cx="50" cy="50" r="9" />
        <path d="M28.79 71.21 A30 30 0 0 0 80 50 A30 30 0 0 0 50 20 A30 30 0 0 0 20 50 L20 60 Q20 66 15 71.5" />
      </g>
    </svg>
  )
}
