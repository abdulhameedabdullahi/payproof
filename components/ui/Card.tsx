import { type HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tinted?: boolean
}

export default function Card({ tinted = false, className = '', children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 ${tinted ? 'bg-navy-50' : 'bg-surface'} ${className}`}
      style={{ boxShadow: 'var(--pp-shadow-card)' }}
      {...props}
    >
      {children}
    </div>
  )
}
