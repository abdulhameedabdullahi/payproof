interface LogoProps {
  variant?: 'full' | 'compact' | 'icon'
  /** Force white logo (for explicit dark backgrounds like navy headers) */
  dark?: boolean
  light?: boolean
  /** Auto-switch between light/dark logo based on the .dark class */
  autoTheme?: boolean
  height?: number
  size?: number
  className?: string
}

export default function Logo({
  variant = 'compact',
  dark = false,
  light = false,
  autoTheme = false,
  height,
  size,
  className = '',
}: LogoProps) {
  const onDark = dark || light
  const h = height ?? size ?? 32

  let lightSrc: string
  let darkSrc: string
  let aspectRatio: number

  if (variant === 'icon') {
    lightSrc = '/brand/payproof-icon.svg'
    darkSrc  = '/brand/payproof-icon-white.svg'
    aspectRatio = 1
  } else if (variant === 'full') {
    lightSrc = '/brand/payproof-logo.svg'
    darkSrc  = '/brand/payproof-logo-dark-background.svg'
    aspectRatio = 433 / 140
  } else {
    lightSrc = '/brand/payproof-logo-compact.svg'
    darkSrc  = '/brand/payproof-logo-dark-background-compact.svg'
    aspectRatio = 433 / 140
  }

  const w = Math.round(h * aspectRatio)
  const shared = { width: w, height: h, style: { height: h, width: w } }

  if (autoTheme) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lightSrc} alt="PayProof" {...shared}
          className={`dark:hidden select-none shrink-0 ${className}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={darkSrc}  alt="PayProof" {...shared}
          className={`hidden dark:block select-none shrink-0 ${className}`} />
      </>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={onDark ? darkSrc : lightSrc}
      alt="PayProof"
      {...shared}
      className={`select-none shrink-0 ${className}`}
    />
  )
}
