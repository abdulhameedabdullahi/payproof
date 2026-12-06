import { CheckCircle2, XCircle } from 'lucide-react'

interface CheckRowProps {
  passed: boolean
  label: string
  reason?: string
  keyLabel?: string
}

export default function CheckRow({ passed, label, reason, keyLabel }: CheckRowProps) {
  return (
    <div className="flex items-start gap-3 py-2.5 first:pt-1 last:pb-1">
      {passed ? (
        <CheckCircle2
          size={18}
          strokeWidth={1.75}
          className="text-brandgreen shrink-0 mt-0.5"
        />
      ) : (
        <XCircle
          size={18}
          strokeWidth={1.75}
          className="text-rejected shrink-0 mt-0.5"
        />
      )}
      <div className="flex-1 min-w-0">
        <span className={`text-sm ${passed ? 'text-slate-700' : 'text-rejected'}`}>
          {label}
        </span>
        {reason && (
          <p className="text-xs text-rejected mt-0.5">{reason}</p>
        )}
      </div>
      {keyLabel && (
        <span className="ml-auto font-mono text-xs text-slate-300 shrink-0">{keyLabel}</span>
      )}
    </div>
  )
}
