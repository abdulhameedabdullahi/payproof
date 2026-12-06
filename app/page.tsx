'use client'

import { useState } from 'react'
import { isAddress } from 'viem'
import { useRouter } from 'next/navigation'
import { Link2, Send, Shield, CheckCircle2, Database, Share2 } from 'lucide-react'
import Logo from '@/components/Logo'
import Button from '@/components/ui/Button'
import Input, { Label, FieldError } from '@/components/ui/Input'

const STEPS = [
  {
    icon: Link2,
    title: 'Create a request',
    body: 'Set the amount and asset. Share the URL and QR code with your customer.',
  },
  {
    icon: Send,
    title: 'Customer pays on X Layer',
    body: 'They send from any wallet, then paste the transaction hash into your pay page.',
  },
  {
    icon: Shield,
    title: 'Circuit decides',
    body: 'A public TapeOut AND circuit checks all 7 on-chain conditions. No circuit, no Verified.',
  },
]

const TRUST_POINTS = [
  { icon: Database, title: 'Real transaction data', body: 'Reads directly from X Layer — not from a screenshot or a third-party report.' },
  { icon: Shield, title: 'Public decision rule', body: 'The TapeOut circuit is public. Anyone can verify that the same logic was applied.' },
  { icon: Share2, title: 'Shareable proof', body: 'Every verified payment gets a permanent proof link you can send to anyone.' },
]

const PRICING = [
  { tier: 'Free', price: '₦0', desc: '20 verifications / month', popular: false },
  { tier: 'Starter', price: '₦3,000', desc: 'Up to 200 verifications / month', popular: true },
  { tier: 'Business', price: '₦10,000', desc: 'Unlimited verifications', popular: false },
  { tier: 'API', price: 'Custom', desc: 'White-label + raw API access', popular: false },
]

const PROOF_CHECKS = [
  { label: 'Transaction found', pass: true },
  { label: 'Recipient matches', pass: true },
  { label: 'Amount matches', pass: true },
  { label: 'Correct token', pass: true },
  { label: 'Not used before', pass: true },
  { label: 'Confirmed on X Layer', pass: true },
  { label: 'Paid after request was created', pass: true },
]

export default function Home() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!isAddress(address)) {
      setError('Enter a valid X Layer address (0x…)')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/merchants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), address }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Something went wrong'); return }
      router.push(`/m/${data.secret}`)
    } catch {
      setError('Network error — please try again')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">

      {/* Nav */}
      <header className="bg-surface border-b border-slate-200 px-6 py-0 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto h-14 flex items-center justify-between">
          <Logo variant="compact" height={28} />
          <Button
            variant="primary"
            size="sm"
            onClick={() => { setShowForm(true); setTimeout(() => document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' }), 50) }}
          >
            For merchants
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-surface px-6 pt-16 pb-20 border-b border-slate-100">
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-12 items-center">
          {/* Left: headline */}
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-widest text-navy-500 mb-5">
              X Layer · TapeOut circuit · Chain 196
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold text-navy-900 leading-tight tracking-tight mb-5" style={{ letterSpacing: '-0.02em' }}>
              Verify every payment.
            </h1>
            <p className="text-slate-500 text-lg leading-relaxed mb-8">
              Stop trusting screenshots. PayProof checks the real transaction on X Layer
              and a public TapeOut circuit makes the decision.
            </p>
            <Button
              variant="primary"
              size="lg"
              onClick={() => { setShowForm(true); setTimeout(() => document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' }), 50) }}
            >
              Start as merchant — free
            </Button>
          </div>

          {/* Right: static proof card */}
          <div className="hidden md:block">
            <div
              className="bg-surface border border-slate-200 rounded-2xl p-5 max-w-sm ml-auto"
              style={{ boxShadow: 'var(--pp-shadow-card)' }}
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 bg-verified-bg text-verified border border-verified-border text-xs font-semibold px-2.5 py-1 rounded-full">
                  <CheckCircle2 size={12} strokeWidth={2} />
                  Payment verified
                </span>
                <span className="text-xs text-slate-400 font-mono ml-auto">PP-7F3A</span>
              </div>
              <div className="mb-4">
                <p className="text-xs text-slate-400 mb-0.5">Acme Supplies · 125 OKB</p>
                <p className="text-xs font-mono text-slate-400">0x8f3a…91c2</p>
              </div>
              <div className="divide-y divide-slate-100">
                {PROOF_CHECKS.map(({ label }) => (
                  <div key={label} className="flex items-center gap-2.5 py-2">
                    <CheckCircle2 size={14} strokeWidth={1.75} className="text-brandgreen shrink-0" />
                    <span className="text-xs text-slate-700">{label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 bg-navy-50 rounded-xl px-3 py-2 font-mono text-xs text-navy-700">
                <span className="text-slate-400">input</span> 0x7f → <span className="text-slate-400">output</span> 0x01
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 px-6 bg-page">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 text-center mb-3">
            How it works
          </p>
          <h2 className="text-2xl font-bold text-navy-900 text-center mb-12" style={{ letterSpacing: '-0.02em' }}>
            Request · Pay · Proof
          </h2>
          <div className="grid sm:grid-cols-3 gap-8">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <div key={title} className="flex flex-col items-center text-center gap-3">
                <div className="relative">
                  <div className="w-14 h-14 rounded-2xl bg-navy-900 flex items-center justify-center">
                    <Icon size={24} strokeWidth={1.5} className="text-white" />
                  </div>
                  <span className="absolute -top-2 -right-2 w-5 h-5 bg-surface border border-slate-200 rounded-full text-xs font-bold text-navy-900 flex items-center justify-center">
                    {i + 1}
                  </span>
                </div>
                <p className="font-semibold text-navy-900 text-sm">{title}</p>
                <p className="text-slate-500 text-sm leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why merchants trust it */}
      <section className="py-14 px-6 bg-surface border-y border-slate-100">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 text-center mb-10">
            Why merchants trust it
          </p>
          <div className="grid sm:grid-cols-3 gap-8">
            {TRUST_POINTS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-navy-50 flex items-center justify-center">
                  <Icon size={20} strokeWidth={1.5} className="text-navy-700" />
                </div>
                <p className="font-semibold text-navy-900 text-sm">{title}</p>
                <p className="text-slate-500 text-sm leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Navy band */}
      <section className="bg-navy-900 py-10 px-6">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center gap-6 justify-between">
          <Logo variant="compact" dark height={28} />
          <p className="text-slate-400 text-sm text-center sm:text-right max-w-sm">
            Built on X Layer (chain 196) and TapeOut — open-circuit verification anyone can check.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-16 px-6 bg-page">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 text-center mb-3">
            Pricing
          </p>
          <h2 className="text-2xl font-bold text-navy-900 text-center mb-2" style={{ letterSpacing: '-0.02em' }}>
            Simple pricing
          </h2>
          <p className="text-slate-500 text-center mb-10 text-sm">No hidden fees. No subscription traps.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PRICING.map(({ tier, price, desc, popular }) => (
              <div
                key={tier}
                className={`rounded-2xl p-5 bg-surface flex flex-col gap-2 ${
                  popular
                    ? 'border-2 border-navy-900'
                    : 'border border-slate-200'
                }`}
                style={{ boxShadow: popular ? 'var(--pp-shadow-card)' : undefined }}
              >
                {popular && (
                  <span className="text-xs font-semibold uppercase tracking-widest text-navy-700">
                    Most popular
                  </span>
                )}
                <p className="font-bold text-navy-900">{tier}</p>
                <p className="text-3xl font-bold text-navy-900 pp-amount">{price}</p>
                <p className="text-sm text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sign-up */}
      <section id="signup" className="py-16 px-6 bg-surface border-t border-slate-100">
        <div className="max-w-md mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 text-center mb-3">
            Get started
          </p>
          <h2 className="text-2xl font-bold text-navy-900 text-center mb-2" style={{ letterSpacing: '-0.02em' }}>
            Create your merchant account
          </h2>
          <p className="text-slate-500 text-center text-sm mb-8">
            You&apos;ll get a secret dashboard URL — bookmark it.
          </p>

          {!showForm ? (
            <div className="text-center">
              <Button variant="primary" size="lg" onClick={() => setShowForm(true)}>
                Create merchant account
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-page border border-slate-200 rounded-2xl p-6 space-y-4"
            >
              <div>
                <Label htmlFor="business-name">Business name</Label>
                <Input
                  id="business-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amina Boutique"
                  required
                />
              </div>

              <div>
                <Label htmlFor="wallet-address">Your X Layer receiving address</Label>
                <Input
                  id="wallet-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value.trim())}
                  placeholder="0x…"
                  required
                  mono
                />
                <p className="mt-1 text-xs text-slate-400">Customers will pay to this address</p>
              </div>

              <FieldError message={error} />

              <Button type="submit" variant="primary" fullWidth disabled={loading}>
                {loading ? 'Creating account…' : 'Create merchant account'}
              </Button>
            </form>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-6 px-6 bg-surface mt-auto">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <Logo variant="compact" height={22} />
          <span>
            Decisions made by TapeOut circuit on X Layer · © 2026 PayProof
          </span>
        </div>
      </footer>
    </div>
  )
}
