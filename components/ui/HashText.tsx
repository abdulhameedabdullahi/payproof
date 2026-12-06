'use client'

import CopyButton from '@/components/CopyButton'

interface HashTextProps {
  value: string
  start?: number
  end?: number
  href?: string
  showCopy?: boolean
  className?: string
}

function truncateMiddle(s: string, start: number, end: number): string {
  if (s.length <= start + end + 1) return s
  return `${s.slice(0, start)}…${s.slice(-end)}`
}

export default function HashText({
  value,
  start = 10,
  end = 8,
  href,
  showCopy = true,
  className = '',
}: HashTextProps) {
  const display = truncateMiddle(value, start, end)

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs text-navy-900 hover:underline underline-offset-2"
          title={value}
        >
          {display}
        </a>
      ) : (
        <span
          className="font-mono text-xs text-slate-700 select-all"
          title={value}
        >
          {display}
        </span>
      )}
      {showCopy && <CopyButton text={value} iconOnly />}
    </span>
  )
}
