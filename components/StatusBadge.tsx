interface StatusBadgeProps {
  status: string
  size?: 'sm' | 'lg'
}

const CONFIGS: Record<string, { dot: string; pill: string; label: string }> = {
  VERIFIED: {
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    label: 'VERIFIED',
  },
  PAID: {
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    label: 'PAID',
  },
  PENDING: {
    dot: 'bg-amber-400',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
    label: 'PENDING',
  },
  OPEN: {
    dot: 'bg-slate-400',
    pill: 'bg-slate-100 text-slate-600 border-slate-200',
    label: 'OPEN',
  },
  REJECTED: {
    dot: 'bg-red-500',
    pill: 'bg-red-50 text-red-700 border-red-200',
    label: 'REJECTED',
  },
  ERROR: {
    dot: 'bg-slate-400',
    pill: 'bg-slate-100 text-slate-500 border-slate-200',
    label: 'ERROR',
  },
}

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const cfg = CONFIGS[status] ?? CONFIGS.ERROR
  const textSize = size === 'lg' ? 'text-sm px-3 py-1' : 'text-xs px-2 py-0.5'
  const dotSize = size === 'lg' ? 'w-2.5 h-2.5' : 'w-1.5 h-1.5'

  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-full font-semibold tracking-wide ${cfg.pill} ${textSize}`}
    >
      <span className={`rounded-full shrink-0 ${cfg.dot} ${dotSize}`} />
      {cfg.label}
    </span>
  )
}
