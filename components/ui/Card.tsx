import { type HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tinted?: boolean
}

export default function Card({ tinted = false, className = '', children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-edge ${tinted ? 'bg-tinted' : 'bg-surface'} ${className}`}
      style={{ boxShadow: 'var(--pp-shadow-card)' }}
      {...props}
    >
      {children}
    </div>
  )
}
