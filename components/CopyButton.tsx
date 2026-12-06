'use client'

import { useState } from 'react'

export default function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  return (
    <button
      onClick={copy}
      className="shrink-0 text-xs text-gray-400 hover:text-blue-600 transition-colors px-1"
      title="Copy"
    >
      {copied ? (label ? '✓ Copied' : '✓') : (label ?? 'Copy')}
    </button>
  )
}
