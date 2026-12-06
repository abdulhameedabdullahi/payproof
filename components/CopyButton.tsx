'use client'

import { useState } from 'react'

interface CopyButtonProps {
  text: string
  label?: string
  iconOnly?: boolean
}

export default function CopyButton({ text, label, iconOnly = false }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  if (iconOnly) {
    return (
      <button
        onClick={copy}
        className="shrink-0 p-1.5 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
        title={copied ? 'Copied!' : 'Copy'}
        aria-label={copied ? 'Copied!' : 'Copy'}
      >
        {copied ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M2 7l3.5 3.5L12 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="4.5" y="1" width="8.5" height="9.5" rx="1.5" stroke="currentColor" strokeWidth="1.25" />
            <path d="M1 4.5h2.5v8h7V15" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
        )}
      </button>
    )
  }

  return (
    <button
      onClick={copy}
      className="shrink-0 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors px-2 py-1 rounded-md"
      title="Copy"
    >
      {copied ? (
        <>
          <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
            <path d="M2 7l3.5 3.5L12 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {label ? 'Copied!' : '✓'}
        </>
      ) : (
        <>
          <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
            <rect x="4.5" y="1" width="8.5" height="9.5" rx="1.5" stroke="currentColor" strokeWidth="1.25" />
            <path d="M1 4.5h2.5v8h7V15" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
          {label ?? 'Copy'}
        </>
      )}
    </button>
  )
}
