'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { FileText, ExternalLink, Plus, X, Wallet } from 'lucide-react'
import { formatAddress } from '@/lib/address'
import Logo from '@/components/Logo'
import CopyButton from '@/components/CopyButton'
import StatusBadge from '@/components/StatusBadge'
import Footer from '@/components/Footer'
import ThemeToggle from '@/components/ThemeToggle'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Input, { Label, FieldError } from '@/components/ui/Input'
import HashText from '@/components/ui/HashText'
import EmptyState from '@/components/ui/EmptyState'
import Skeleton from '@/components/ui/Skeleton'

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

function StatCard({ label, value, dotColor }: { label: string; value: number; dotColor?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-1">
        {dotColor && <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />}
        <p className="text-xs font-semibold text-muted uppercase tracking-wide">{label}</p>
      </div>
      <p className="text-2xl font-bold text-txt pp-amount">{value}</p>
    </Card>
  )
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function Dashboard() {
  const params = useParams<{ secret: string }>()
  const router = useRouter()
  const secret = params.secret

  const [merchant, setMerchant] = useState<Merchant | null>(null)
  const [error, setError] = useState('')
  const [addrFmt, setAddrFmt] = useState<'hex' | 'xko'>('hex')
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
    <div className="min-h-screen bg-page flex items-center justify-center p-4">
      <div className="text-center">
        <p className="text-rejected font-medium mb-2">{error}</p>
        <button onClick={() => router.push('/')} className="text-txt-soft text-sm underline underline-offset-2">
          Go home
        </button>
      </div>
    </div>
  )

  if (!merchant) return (
    <div className="min-h-screen bg-page flex flex-col">
      <header className="bg-navy-900 px-6 h-14 flex items-center justify-between">
        <Logo variant="compact" dark height={28} />
        <ThemeToggle className="text-slate-400 hover:text-white hover:bg-white/10" />
      </header>
      <div className="flex-1 max-w-2xl mx-auto w-full px-4 py-8 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0,1,2,3].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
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
    <div className="min-h-screen bg-page flex flex-col">
      {/* Top bar */}
      <header className="bg-navy-900 px-4 sm:px-6 h-14 flex items-center">
        <div className="max-w-2xl mx-auto w-full flex items-center justify-between gap-4">
          <Logo variant="compact" dark height={28} />
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-white font-semibold text-sm truncate max-w-[120px] sm:max-w-[180px]">
                {merchant.name}
              </span>
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-xs text-slate-400">
                  {formatAddress(merchant.address, addrFmt).slice(0, addrFmt === 'hex' ? 6 : 7)}…{merchant.address.slice(-4)}
                </span>
                <button
                  onClick={() => setAddrFmt(f => f === 'hex' ? 'xko' : 'hex')}
                  title={addrFmt === 'hex' ? 'Show as XKO' : 'Show as 0x'}
                  className="text-[10px] font-semibold text-slate-300 hover:text-white bg-navy-700 hover:bg-navy-700/80 px-1.5 py-0.5 rounded transition-colors"
                >
                  {addrFmt === 'hex' ? 'XKO' : '0x'}
                </button>
                <CopyButton text={formatAddress(merchant.address, addrFmt)} iconOnly />
              </div>
            </div>
            <ThemeToggle className="text-slate-400 hover:text-white hover:bg-white/10 shrink-0" />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8">
        {/* Wallet sign-in prompt */}
        <div className="mb-6 flex items-center gap-3 bg-tinted border border-edge rounded-xl px-4 py-3 text-sm">
          <Wallet size={15} strokeWidth={1.5} className="text-muted shrink-0" />
          <p className="text-muted text-xs flex-1">
            Next time, sign in faster with your wallet — no URL needed.
          </p>
          <a href="/" className="text-xs font-semibold text-txt-soft hover:text-txt underline underline-offset-2 shrink-0">
            Sign in with wallet
          </a>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          <StatCard label="Total" value={total} />
          <StatCard label="Verified" value={verified} dotColor="bg-brandgreen" />
          <StatCard label="Pending" value={pending} dotColor="bg-pending" />
          <StatCard label="Rejected" value={rejected} dotColor="bg-rejected" />
        </div>

        {/* New request */}
        <div className="mb-6">
          {!showNewRequest ? (
            <Button
              variant="primary"
              size="md"
              onClick={() => { setShowNewRequest(true); setNewRef('') }}
            >
              <Plus size={16} strokeWidth={2} />
              New payment request
            </Button>
          ) : (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-txt">New payment request</h2>
                <button
                  onClick={() => { setShowNewRequest(false); setNewRef('') }}
                  className="p-1.5 text-muted hover:text-txt rounded-lg hover:bg-tinted transition-colors"
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>

              {newRef ? (
                <div className="text-center py-2">
                  <p className="text-verified font-semibold mb-3">Request created</p>
                  <p className="text-sm text-muted mb-2">Share this pay link:</p>
                  <div className="flex items-center gap-2 bg-page border border-edge rounded-xl px-3 py-2 mb-4">
                    <span className="text-sm font-mono text-txt-soft truncate flex-1">
                      {appUrl}/pay/{newRef}
                    </span>
                    <CopyButton text={`${appUrl}/pay/${newRef}`} iconOnly />
                  </div>
                  <button
                    onClick={() => { setShowNewRequest(false); setNewRef('') }}
                    className="text-txt-soft text-sm underline underline-offset-2"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreateRequest} className="space-y-4">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Label htmlFor="amount">Amount</Label>
                      <Input
                        id="amount"
                        type="number"
                        step="any"
                        min="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00"
                        required
                      />
                    </div>
                    <div className="w-28">
                      <Label htmlFor="asset">Asset</Label>
                      <select
                        id="asset"
                        value={asset}
                        onChange={(e) => setAsset(e.target.value)}
                        className="w-full border border-edge rounded-xl px-3 py-2.5 text-sm bg-surface text-txt focus:outline-none focus:border-txt-soft focus:ring-2 focus:ring-txt/15 transition-colors"
                      >
                        <option value="OKB">OKB</option>
                        {process.env.NEXT_PUBLIC_USDT0_ADDRESS && <option value="USDT0">USDT0</option>}
                      </select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="note">Note / order ref <span className="font-normal text-muted">(optional)</span></Label>
                    <Input
                      id="note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. Order #1234"
                    />
                  </div>

                  <FieldError message={createError} />

                  <div className="flex gap-2">
                    <Button type="submit" variant="primary" disabled={creating} className="flex-1">
                      {creating ? 'Creating…' : 'Create request'}
                    </Button>
                    <Button type="button" variant="ghost" size="md" onClick={() => setShowNewRequest(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          )}
        </div>

        {/* Request list */}
        <div>
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">
            Payment requests
          </p>

          {merchant.requests.length === 0 ? (
            <Card>
              <EmptyState
                icon={<FileText size={22} strokeWidth={1.5} />}
                heading="No payment requests yet"
                subtext="Create your first one above."
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {merchant.requests.map((req) => (
                <Card key={req.id} className="p-4">
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-muted">{req.ref}</p>
                      <p className="font-semibold text-txt text-sm mt-0.5 pp-amount">
                        {req.amount} <span className="font-normal text-muted">{req.asset}</span>
                      </p>
                      {req.note && (
                        <p className="text-xs text-muted mt-0.5 truncate">{req.note}</p>
                      )}
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-muted">{formatDate(req.createdAt)}</span>
                    <a
                      href={`/pay/${req.ref}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-txt-soft hover:text-txt font-medium transition-colors"
                    >
                      <ExternalLink size={12} strokeWidth={1.5} />
                      Pay link
                    </a>
                    <CopyButton text={`${appUrl}/pay/${req.ref}`} label="Copy link" />
                  </div>

                  {/* Verification history */}
                  {req.verifications.length > 0 && (
                    <div className="mt-3 border-t border-edge pt-3 space-y-1.5">
                      {req.verifications.map((v) => (
                        <div key={v.id} className="flex items-center gap-2">
                          <StatusBadge status={v.status} />
                          <HashText
                            value={v.txHash}
                            start={8}
                            end={6}
                            href={`/v/${v.id}`}
                            showCopy={false}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer circuitId={circuitId} isMock={isMock} />
    </div>
  )
}
