interface LogoProps {
  size?: number
  showWordmark?: boolean
  light?: boolean
}

export default function Logo({ size = 28, showWordmark = true, light = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width={size}
        height={Math.round(size * 44 / 36)}
        viewBox="0 0 36 44"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        aria-hidden="true"
      >
        <rect x="1" y="1" width="34" height="38" rx="7" fill="#10B981" />
        <rect x="8" y="12" width="12" height="2.5" rx="1.25" fill="white" fillOpacity="0.55" />
        <rect x="8" y="17" width="20" height="2.5" rx="1.25" fill="white" fillOpacity="0.35" />
        <path
          d="M9 29l6 6 13-13"
          stroke="white"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className="font-bold tracking-tight leading-none"
          style={{
            fontSize: Math.round(size * 0.75),
            color: light ? '#ffffff' : '#0B1B2B',
          }}
        >
          PayProof
        </span>
      )}
    </span>
  )
}
