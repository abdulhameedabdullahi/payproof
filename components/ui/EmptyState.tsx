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
        <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-tinted flex items-center justify-center text-muted">
          {icon}
        </div>
      )}
      <p className="font-semibold text-txt-soft">{heading}</p>
      {subtext && <p className="text-sm text-muted mt-1">{subtext}</p>}
    </div>
  )
}
