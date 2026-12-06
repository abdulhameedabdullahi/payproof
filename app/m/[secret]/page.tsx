'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Logo from '@/components/Logo'
import CopyButton from '@/components/CopyButton'
import StatusBadge from '@/components/StatusBadge'
import Footer from '@/components/Footer'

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
  processor?: string
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-2xl font-black ${accent ?? 'text-[#0B1B2B]'}`}>{value}</p>
    </div>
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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="text-center">
        <p className="text-red-600 font-medium mb-2">{error}</p>
        <button onClick={() => router.push('/')} className="text-emerald-600 text-sm underline">Go home</button>
      </div>
    </div>
  )

  if (!merchant) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="animate-pulse flex flex-col gap-4 w-full max-w-2xl px-4 pt-20">
        <div className="h-8 w-48 bg-slate-200 rounded" />
        <div className="h-4 w-72 bg-slate-100 rounded" />
        <div className="grid grid-cols-4 gap-3 mt-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 bg-slate-200 rounded-xl" />)}
        </div>
      </div>
    </div>
  )

  const isMock = merchant.requests.some((r) => r.verifications.some((v) => v.processor === 'mock'))
  const circuitId = process.env.NEXT_PUBLIC_PAYPROOF_CIRCUIT_ID

  const total = merchant.requests.length
  const verified = merchant.requests.filter((r) => r.status === 'PAID').length
  const pending = merchant.requests.filter((r) =>
    r.verifications.some((v) => v.status === 'PENDING')
  ).length
  const rejected = merchant.requests.filter((r) =>
    r.verifications.some((v) => v.status === 'REJECTED')
  ).length

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-[#0B1B2B] px-6 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-4">
          <Logo light />
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-white font-semibold truncate max-w-[140px]">{merchant.name}</span>
            <span className="text-slate-500 font-mono text-xs truncate max-w-[100px] hidden sm:block">
              {merchant.address.slice(0, 10)}…
            </span>
            <CopyButton text={merchant.address} iconOnly />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          <StatCard label="Total" value={total} />
          <StatCard label="Verified" value={verified} accent="text-emerald-600" />
          <StatCard label="Pending" value={pending} accent="text-amber-500" />
          <StatCard label="Rejected" value={rejected} accent="text-red-500" />
        </div>

        {/* New request */}
        <div className="mb-6">
          {!showNewRequest ? (
            <button
              onClick={() => { setShowNewRequest(true); setNewRef('') }}
              className="bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-5 py-2.5 rounded-xl transition-colors text-sm"
            >
              + New payment request
            </button>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <h2 className="font-bold text-[#0B1B2B] mb-4">New payment request</h2>

              {newRef ? (
                <div className="text-center py-2">
                  <p className="text-emerald-700 font-semibold mb-3">Request created!</p>
                  <p className="text-sm text-slate-500 mb-2">Share this pay link:</p>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mb-4">
                    <span className="text-sm font-mono text-slate-700 truncate flex-1">
                      {appUrl}/pay/{newRef}
                    </span>
                    <CopyButton text={`${appUrl}/pay/${newRef}`} iconOnly />
                  </div>
                  <button
                    onClick={() => { setShowNewRequest(false); setNewRef('') }}
                    className="text-emerald-600 text-sm underline"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreateRequest}>
                  <div className="flex gap-3 mb-4">
                    <label className="flex-1">
                      <span className="text-sm font-medium text-slate-700 mb-1 block">Amount</span>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00"
                        required
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                      />
                    </label>
                    <label className="w-28">
                      <span className="text-sm font-medium text-slate-700 mb-1 block">Asset</span>
                      <select
                        value={asset}
                        onChange={(e) => setAsset(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                      >
                        <option value="OKB">OKB</option>
                        {process.env.NEXT_PUBLIC_USDT0_ADDRESS && <option value="USDT0">USDT0</option>}
                      </select>
                    </label>
                  </div>
                  <label className="block mb-4">
                    <span className="text-sm font-medium text-slate-700 mb-1 block">Note / order ref (optional)</span>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. Order #1234"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                  </label>
                  {createError && <p className="text-red-600 text-sm mb-3">{createError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={creating}
                      className="flex-1 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm transition-colors"
                    >
                      {creating ? 'Creating…' : 'Create request'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewRequest(false)}
                      className="px-4 py-2 text-slate-400 text-sm hover:text-slate-600"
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
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Payment requests</h2>
          {merchant.requests.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <p className="text-4xl mb-3">📄</p>
              <p className="font-medium">No payment requests yet.</p>
              <p className="text-sm">Create your first one above.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {merchant.requests.map((req) => (
                <div key={req.id} className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <span className="font-mono text-xs text-slate-400">{req.ref}</span>
                      <p className="font-bold text-[#0B1B2B] text-sm mt-0.5">
                        {req.amount} <span className="text-emerald-600">{req.asset}</span>
                      </p>
                      {req.note && <p className="text-xs text-slate-400 mt-0.5">{req.note}</p>}
                    </div>
                    <StatusBadge status={req.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-2">
                    <a
                      href={`/pay/${req.ref}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-emerald-600 hover:underline font-medium"
                    >
                      Pay link ↗
                    </a>
                    <CopyButton text={`${appUrl}/pay/${req.ref}`} label="Copy link" />
                  </div>
                  {req.verifications.length > 0 && (
                    <div className="mt-3 border-t border-slate-100 pt-3 space-y-1.5">
                      {req.verifications.map((v) => (
                        <div key={v.id} className="flex items-center gap-2 text-xs">
                          <StatusBadge status={v.status} />
                          <a
                            href={`/v/${v.id}`}
                            className="font-mono text-slate-400 hover:text-emerald-600 truncate max-w-[180px] transition-colors"
                          >
                            {v.txHash.slice(0, 18)}…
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
      </main>

      <Footer circuitId={circuitId} isMock={isMock} />
    </div>
  )
}
