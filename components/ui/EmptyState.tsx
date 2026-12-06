import { type ReactNode } from 'react'

interface EmptyStateProps {
  icon?: ReactNode
  heading: string
  subtext?: string
}

export default function EmptyState({ icon, heading, subtext }: EmptyStateProps) {
  return (
    <div className="text-center py-16 px-4">
      {icon && (
        <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-navy-50 flex items-center justify-center text-navy-500">
          {icon}
        </div>
      )}
      <p className="font-semibold text-slate-700">{heading}</p>
      {subtext && <p className="text-sm text-slate-400 mt-1">{subtext}</p>}
    </div>
  )
}
