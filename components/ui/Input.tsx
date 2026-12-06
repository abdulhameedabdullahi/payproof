import { type InputHTMLAttributes, type LabelHTMLAttributes } from 'react'

export function Label({
  children,
  className = '',
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={`block text-sm font-medium text-slate-700 mb-1.5 ${className}`} {...props}>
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
      className={`w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-surface
        placeholder:text-slate-400
        focus:outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-900/20
        disabled:bg-page disabled:text-slate-400
        ${mono ? 'font-mono' : ''}
        ${className}`}
      {...props}
    />
  )
}
