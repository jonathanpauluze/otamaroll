/*
 * Otamaroll logo: an eighth note with a face, inspired by (not copying) the
 * instrument. The flag waves off the top of the stem, the stem carries three
 * note colors inside its width, and the head doubles as the "O" of the name.
 * Ink follows `currentColor` and the face uses the panel color, so it fits both themes.
 */
const FLAG =
  'M28.5 7C28.5 3 30.5 1 34 1C38.5 1 41 4.8 45 6.3C48 7.4 50.5 6.6 52.5 4.6C53.6 3.6 54.9 4.4 54.3 5.8C52.3 11.4 47.6 14 43.4 13.4C39.8 12.9 37.6 10.2 35.5 10.2V11H28.5Z'

function Shapes() {
  return (
    <>
      <rect x="28.5" y="5" width="7" height="27" fill="currentColor" />
      <rect x="28.5" y="12.5" width="7" height="2.6" fill="#d9534f" />
      <rect x="28.5" y="17" width="7" height="2.6" fill="#f3cd3f" />
      <rect x="28.5" y="21.5" width="7" height="2.6" fill="#52a8dd" />
      <path d={FLAG} fill="currentColor" />
      <circle cx="32" cy="44" r="16" fill="var(--panel)" stroke="currentColor" strokeWidth="4" />
      <circle cx="26.5" cy="39.5" r="2.1" fill="currentColor" />
      <circle cx="37.5" cy="39.5" r="2.1" fill="currentColor" />
      <ellipse cx="32" cy="48" rx="5" ry="4.4" fill="currentColor" />
    </>
  )
}

/** The symbol alone (phones, small spaces). */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo-mark">
      <Shapes />
    </svg>
  )
}

/** Symbol + name: the head is the "O", then "tama" and a bold "roll". */
export function LogoLockup({ height = 38 }: { height?: number }) {
  return (
    <svg height={height} viewBox="0 0 212 64" role="img" aria-label="Otamaroll" className="logo-lockup">
      <g transform="translate(-1,11.5) scale(0.8)">
        <Shapes />
      </g>
      <text x="38" y="59" fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" fontSize="40" letterSpacing="-0.6" fill="currentColor">
        tama<tspan fontWeight="750">roll</tspan>
      </text>
    </svg>
  )
}
