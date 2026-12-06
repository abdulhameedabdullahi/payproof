'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import CopyButton from '@/components/CopyButton'

interface Merchant {
  id: string
  name: string
  address: string
  secret: string
  requests: PaymentRequest[]
}

interface PaymentRequest {
  id: string
  ref: string
  asset: string
  amount: string
  note: string | null
  status: string
  createdAt: string
  verifications: Verification[]
}

interface Verification {
  id: string
  status: string
  txHash: string
  createdAt: string
}

function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    OPEN: 'bg-gray-100 text-gray-700',
    PAID: 'bg-green-100 text-green-700',
    VERIFIED: 'bg-green-100 text-green-700',
    PENDING: 'bg-amber-100 text-amber-700',
    REJECTED: 'bg-red-100 text-red-700',
    ERROR: 'bg-gray-100 text-gray-500',
  }
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${cls[status] ?? cls.ERROR}`}>
      {status}
    </span>
  )
}

export default function Dashboard() {
  const params = useParams<{ secret: string }>()
  const router = useRouter()
  const secret = params.secret

  const [merchant, setMerchant] = useState<Merchant | null>(null)
  const [error, setError] = useState('')
  const [showNewRequest, setShowNewRequest] = useState(false)
  const [amount, setAmount] = useState('')
  const [asset, setAsset] = useState('OKB')
  const [note, setNote] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [newRef, setNewRef] = useState('')
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? (typeof window !== 'undefined' ? window.location.origin : '')

  async function fetchMerchant() {
    try {
      const res = await fetch(`/api/merchants/${secret}`)
      if (!res.ok) { setError('Dashboard not found — check your URL'); return }
      setMerchant(await res.json())
    } catch {
      setError('Failed to load dashboard')
    }
  }

  useEffect(() => { fetchMerchant() }, [secret])

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault()
    setCreateError('')
    setCreating(true)
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, amount, asset, note: note || undefined }),
      })
      const data = await res.json()
      if (!res.ok) { setCreateError(data.error ?? 'Failed to create request'); return }
      setNewRef(data.ref)
      setAmount('')
      setNote('')
      await fetchMerchant()
    } catch {
      setCreateError('Network error')
    } finally {
      setCreating(false)
    }
  }

  if (error) return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="text-center">
        <p className="text-red-600 font-medium mb-2">{error}</p>
        <button onClick={() => router.push('/')} className="text-blue-600 text-sm underline">Go home</button>
      </div>
    </main>
  )

  if (!merchant) return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-gray-400 text-sm">Loading…</div>
    </main>
  )

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">{merchant.name}</h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-gray-400 font-mono truncate">{merchant.address}</span>
            <CopyButton text={merchant.address} />
          </div>
        </div>

        {/* New request button */}
        <div className="mb-6">
          {!showNewRequest ? (
            <button
              onClick={() => { setShowNewRequest(true); setNewRef('') }}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-lg transition-colors text-sm"
            >
              + New payment request
            </button>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl p-5">
              <h2 className="font-semibold text-gray-900 mb-4">New payment request</h2>

              {newRef ? (
                <div className="text-center py-2">
                  <p className="text-green-700 font-medium mb-3">Request created!</p>
                  <p className="text-sm text-gray-600 mb-2">Share this pay link with your customer:</p>
                  <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 mb-4">
                    <span className="text-sm font-mono text-gray-800 truncate flex-1">
                      {appUrl}/pay/{newRef}
                    </span>
                    <CopyButton text={`${appUrl}/pay/${newRef}`} />
                  </div>
                  <button
                    onClick={() => { setShowNewRequest(false); setNewRef('') }}
                    className="text-blue-600 text-sm underline"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreateRequest}>
                  <div className="flex gap-3 mb-4">
                    <label className="flex-1">
                      <span className="text-sm font-medium text-gray-700 mb-1 block">Amount</span>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00"
                        required
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </label>
                    <label className="w-28">
                      <span className="text-sm font-medium text-gray-700 mb-1 block">Asset</span>
                      <select
                        value={asset}
                        onChange={(e) => setAsset(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      >
                        <option value="OKB">OKB</option>
                        {process.env.NEXT_PUBLIC_USDT0_ADDRESS && <option value="USDT0">USDT0</option>}
                      </select>
                    </label>
                  </div>
                  <label className="block mb-4">
                    <span className="text-sm font-medium text-gray-700 mb-1 block">Note / order ref (optional)</span>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. Order #1234"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </label>
                  {createError && <p className="text-red-600 text-sm mb-3">{createError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={creating}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2 rounded-lg text-sm transition-colors"
                    >
                      {creating ? 'Creating…' : 'Create request'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewRequest(false)}
                      className="px-4 py-2 text-gray-500 text-sm hover:text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Request list */}
        <div>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Payment requests</h2>
          {merchant.requests.length === 0 ? (
            <p className="text-gray-400 text-sm">No requests yet.</p>
          ) : (
            <div className="space-y-3">
              {merchant.requests.map((req) => (
                <div key={req.id} className="bg-white border border-gray-200 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <span className="font-mono text-xs text-gray-500">{req.ref}</span>
                      <p className="font-semibold text-gray-900 text-sm">
                        {req.amount} {req.asset}
                      </p>
                      {req.note && <p className="text-xs text-gray-400">{req.note}</p>}
                    </div>
                    <StatusBadge status={req.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-2">
                    <a
                      href={`/pay/${req.ref}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-blue-600 underline"
                    >
                      Pay link
                    </a>
                    <CopyButton text={`${appUrl}/pay/${req.ref}`} label="Copy link" />
                  </div>
                  {req.verifications.length > 0 && (
                    <div className="mt-3 border-t border-gray-100 pt-3 space-y-1">
                      {req.verifications.map((v) => (
                        <div key={v.id} className="flex items-center gap-2 text-xs">
                          <StatusBadge status={v.status} />
                          <a
                            href={`/v/${v.id}`}
                            className="font-mono text-gray-400 hover:text-blue-600 truncate max-w-[180px]"
                          >
                            {v.txHash}
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <footer className="text-center py-4 text-xs text-gray-400 border-t border-gray-100 mt-8">
        PayProof · Built on X Layer and TapeOut
      </footer>
    </main>
  )
}
