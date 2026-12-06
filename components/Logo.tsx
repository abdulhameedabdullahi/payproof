interface LogoProps {
  variant?: 'full' | 'compact' | 'icon'
  dark?: boolean
  light?: boolean
  height?: number
  size?: number
  className?: string
}

export default function Logo({
  variant = 'compact',
  dark = false,
  light = false,
  height,
  size,
  className = '',
}: LogoProps) {
  const onDark = dark || light
  const h = height ?? size ?? 32

  let src: string
  let aspectRatio: number

  if (variant === 'icon') {
    src = onDark ? '/brand/payproof-icon-white.svg' : '/brand/payproof-icon.svg'
    aspectRatio = 1
  } else if (variant === 'full') {
    src = onDark
      ? '/brand/payproof-logo-dark-background.svg'
      : '/brand/payproof-logo.svg'
    aspectRatio = 433 / 140
  } else {
    src = onDark
      ? '/brand/payproof-logo-dark-background-compact.svg'
      : '/brand/payproof-logo-compact.svg'
    aspectRatio = 433 / 140
  }

  const w = Math.round(h * aspectRatio)

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="PayProof"
      width={w}
      height={h}
      style={{ height: h, width: w }}
      className={`select-none shrink-0 ${className}`}
    />
  )
}
