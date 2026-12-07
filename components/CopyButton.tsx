'use client'

import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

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
        className="shrink-0 p-1.5 rounded-md text-muted hover:text-txt hover:bg-tinted transition-colors"
        title={copied ? 'Copied!' : 'Copy'}
        aria-label={copied ? 'Copied!' : 'Copy'}
      >
        {copied
          ? <Check size={14} strokeWidth={2} className="text-brandgreen" />
          : <Copy size={14} strokeWidth={1.5} />
        }
      </button>
    )
  }

  return (
    <button
      onClick={copy}
      className="shrink-0 inline-flex items-center gap-1 text-xs text-muted hover:text-txt hover:bg-tinted transition-colors px-2 py-1 rounded-md"
      title="Copy"
    >
      {copied ? (
        <>
          <Check size={12} strokeWidth={2} className="text-brandgreen" />
          {label ? 'Copied!' : 'Copied'}
        </>
      ) : (
        <>
          <Copy size={12} strokeWidth={1.5} />
          {label ?? 'Copy'}
        </>
      )}
    </button>
  )
}
