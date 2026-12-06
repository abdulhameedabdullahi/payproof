import { CheckCircle2, Clock, XCircle, AlertCircle } from 'lucide-react'

interface StatusBadgeProps {
  status: string
  size?: 'sm' | 'lg'
}

type Config = {
  icon: typeof CheckCircle2
  pill: string
  label: string
}

const CONFIGS: Record<string, Config> = {
  VERIFIED: {
    icon: CheckCircle2,
    pill: 'bg-verified-bg text-verified border-verified-border',
    label: 'Verified',
  },
  PAID: {
    icon: CheckCircle2,
    pill: 'bg-verified-bg text-verified border-verified-border',
    label: 'Paid',
  },
  PENDING: {
    icon: Clock,
    pill: 'bg-pending-bg text-pending border-pending-border',
    label: 'Pending',
  },
  OPEN: {
    icon: Clock,
    pill: 'bg-errorstate-bg text-errorstate border-errorstate-border',
    label: 'Open',
  },
  REJECTED: {
    icon: XCircle,
    pill: 'bg-rejected-bg text-rejected border-rejected-border',
    label: 'Rejected',
  },
  ERROR: {
    icon: AlertCircle,
    pill: 'bg-errorstate-bg text-errorstate border-errorstate-border',
    label: 'Error',
  },
}

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const cfg = CONFIGS[status] ?? CONFIGS.ERROR
  const Icon = cfg.icon
  const iconSize = size === 'lg' ? 16 : 13
  const textClass = size === 'lg' ? 'text-sm px-3 py-1' : 'text-xs px-2 py-0.5'

  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-full font-semibold tracking-wide ${cfg.pill} ${textClass}`}
    >
      <Icon size={iconSize} strokeWidth={1.75} className="shrink-0" />
      {cfg.label}
    </span>
  )
}
