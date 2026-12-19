/** Crescent moon inside an open circle. */
export function Logo({ size = 40, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lg-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3d63" />
          <stop offset="1" stopColor="#151b2b" />
        </linearGradient>
        <linearGradient id="lg-moon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f0e8" />
          <stop offset="1" stopColor="#a69bc9" />
        </linearGradient>
        <mask id="lg-cut">
          <rect width="64" height="64" fill="white" />
          <circle cx="38.5" cy="26.5" r="11.5" fill="black" />
        </mask>
      </defs>
      {tile && <rect width="64" height="64" rx="16" fill="url(#lg-bg)" />}
      <circle cx="32" cy="32" r="21" fill="none" stroke="#a69bc9" strokeWidth="3" strokeLinecap="round" strokeDasharray="112 20" transform="rotate(-25 32 32)" opacity="0.9" />
      <circle cx="32" cy="32" r="13" fill="url(#lg-moon)" mask="url(#lg-cut)" />
    </svg>
  )
}
