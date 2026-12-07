import { type InputHTMLAttributes, type LabelHTMLAttributes } from 'react'

export function Label({ children, className = '', ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={`block text-sm font-medium text-txt-soft mb-1.5 ${className}`} {...props}>
      {children}
    </label>
  )
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1.5 text-xs text-rejected">{message}</p>
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean
}

export default function Input({ mono = false, className = '', ...props }: InputProps) {
  return (
    <input
      className={`w-full border border-edge rounded-xl px-3 py-2.5 text-sm bg-surface text-txt
        placeholder:text-muted
        focus:outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-900/15
        dark:focus:ring-white/10
        disabled:bg-tinted disabled:text-muted disabled:cursor-not-allowed
        transition-colors
        ${mono ? 'font-mono' : ''}
        ${className}`}
      {...props}
    />
  )
}
