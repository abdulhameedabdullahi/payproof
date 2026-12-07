'use client'

import { useState } from 'react'
import { normalizeAddress } from '@/lib/address'
import { useRouter } from 'next/navigation'
import { Link2, Send, Shield, CheckCircle2, Database, Share2 } from 'lucide-react'
import Logo from '@/components/Logo'
import Footer from '@/components/Footer'
import Button from '@/components/ui/Button'
import Input, { Label, FieldError } from '@/components/ui/Input'
import ThemeToggle from '@/components/ThemeToggle'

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
  { icon: Share2, title: 'Shareable proof', body: 'Every verified payment gets a shareable proof link you can send to anyone.' },
]

const PRICING = [
  { tier: 'Free', price: '₦0', desc: '20 verifications / month', popular: false },
  { tier: 'Starter', price: '₦3,000', desc: 'Up to 300 verifications / month', popular: true },
  { tier: 'Business', price: '₦10,000', desc: 'Up to 2,000 verifications / month', popular: false },
  { tier: 'API', price: 'Custom', desc: 'White-label + raw API access', popular: false },
]

const PROOF_CHECKS = [
  { label: 'Transaction found' },
  { label: 'Recipient matches' },
  { label: 'Amount matches' },
  { label: 'Correct token' },
  { label: 'Not used before' },
  { label: 'Confirmed on X Layer' },
  { label: 'Paid after request was created' },
]

export default function Home() {
  const router = useRouter()

  /* ── Create account ───── */
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  /* ── Access existing ──── */
  const [mode, setMode] = useState<'create' | 'access'>('create')
  const [dashSecret, setDashSecret] = useState('')
  const [accessError, setAccessError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    let normalizedAddr: string
    try {
      normalizedAddr = normalizeAddress(address)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid X Layer address (0x… or XKO…)')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/merchants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), address: normalizedAddr }),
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

  function handleAccess(e: React.FormEvent) {
    e.preventDefault()
    setAccessError('')
    let secret = dashSecret.trim()
    const urlMatch = secret.match(/\/m\/([a-zA-Z0-9]+)/)
    if (urlMatch) {
      secret = urlMatch[1]
    } else if (secret.startsWith('http')) {
      setAccessError('Could not find /m/<secret> in that URL — paste the full dashboard URL or just the secret')
      return
    }
    if (!secret) {
      setAccessError('Paste your dashboard URL or the secret from your bookmark')
      return
    }
    router.push(`/m/${secret}`)
  }

  return (
    <div className="min-h-screen flex flex-col">

      {/* Nav */}
      <header className="bg-surface border-b border-edge px-4 sm:px-6 py-0 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto h-14 flex items-center justify-between gap-3">
          <Logo variant="compact" autoTheme height={28} />
          <div className="flex items-center gap-2">
            <ThemeToggle className="text-muted hover:text-txt hover:bg-tinted" />
            <Button
              variant="primary"
              size="sm"
              onClick={() => document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' })}
            >
              For merchants
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-surface px-4 sm:px-6 pt-14 pb-18 border-b border-edge">
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 items-center py-6 md:py-10">
          {/* Left: headline */}
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-widest text-navy-500 mb-5">
              X Layer · TapeOut circuit · Chain 196
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold text-txt leading-tight tracking-tight mb-5" style={{ letterSpacing: '-0.02em' }}>
              Verify every payment.
            </h1>
            <p className="text-muted text-lg leading-relaxed mb-8">
              Stop trusting screenshots. PayProof checks the real transaction on X Layer
              and a public TapeOut circuit makes the decision.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="lg"
                onClick={() => { setMode('create'); document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' }) }}
              >
                Start as merchant — free
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => { setMode('access'); document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' }) }}
              >
                Access my dashboard
              </Button>
            </div>
          </div>

          {/* Right: static proof card */}
          <div className="hidden md:block">
            <div
              className="bg-surface border border-edge rounded-2xl p-5 max-w-sm ml-auto"
              style={{ boxShadow: 'var(--pp-shadow-card)' }}
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 bg-verified-bg text-verified border border-verified-border text-xs font-semibold px-2.5 py-1 rounded-full">
                  <CheckCircle2 size={12} strokeWidth={2} />
                  Payment verified
                </span>
                <span className="text-xs text-muted font-mono ml-auto">PP-7F3A</span>
              </div>
              <div className="mb-4">
                <p className="text-xs text-muted mb-0.5">Acme Supplies · 0.005 OKB</p>
                <p className="text-xs font-mono text-muted">0x8f3a…91c2</p>
              </div>
              <div className="divide-y divide-edge">
                {PROOF_CHECKS.map(({ label }) => (
                  <div key={label} className="flex items-center gap-2.5 py-2">
                    <CheckCircle2 size={14} strokeWidth={1.75} className="text-brandgreen shrink-0" />
                    <span className="text-xs text-txt-soft">{label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 bg-tinted rounded-xl px-3 py-2 font-mono text-xs text-txt-soft">
                <span className="text-muted">input</span> 0x7f → <span className="text-muted">output</span> 0x01
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 px-4 sm:px-6 bg-page">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted text-center mb-3">
            How it works
          </p>
          <h2 className="text-2xl font-bold text-txt text-center mb-12" style={{ letterSpacing: '-0.02em' }}>
            Request · Pay · Proof
          </h2>
          <div className="grid sm:grid-cols-3 gap-8">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <div key={title} className="flex flex-col items-center text-center gap-3">
                <div className="relative">
                  <div className="w-14 h-14 rounded-2xl bg-navy-900 flex items-center justify-center">
                    <Icon size={24} strokeWidth={1.5} className="text-white" />
                  </div>
                  <span className="absolute -top-2 -right-2 w-5 h-5 bg-surface border border-edge rounded-full text-xs font-bold text-txt flex items-center justify-center">
                    {i + 1}
                  </span>
                </div>
                <p className="font-semibold text-txt text-sm">{title}</p>
                <p className="text-muted text-sm leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why merchants trust it */}
      <section className="py-14 px-4 sm:px-6 bg-surface border-y border-edge">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted text-center mb-10">
            Why merchants trust it
          </p>
          <div className="grid sm:grid-cols-3 gap-8">
            {TRUST_POINTS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex flex-col gap-3">
                <div className="w-10 h-10 rounded-xl bg-tinted flex items-center justify-center">
                  <Icon size={20} strokeWidth={1.5} className="text-navy-700 dark:text-navy-500" />
                </div>
                <p className="font-semibold text-txt text-sm">{title}</p>
                <p className="text-muted text-sm leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Navy band */}
      <section className="bg-navy-900 py-10 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center gap-6 justify-between">
          <Logo variant="compact" dark height={28} />
          <p className="text-slate-400 text-sm text-center sm:text-right max-w-sm">
            Built on X Layer (chain 196) and TapeOut — open-circuit verification anyone can check.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-16 px-4 sm:px-6 bg-page">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted text-center mb-3">
            Pricing
          </p>
          <h2 className="text-2xl font-bold text-txt text-center mb-2" style={{ letterSpacing: '-0.02em' }}>
            Simple pricing
          </h2>
          <p className="text-muted text-center mb-10 text-sm">No hidden fees. No subscription traps.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            {PRICING.map(({ tier, price, desc, popular }) => (
              <div
                key={tier}
                className={`rounded-2xl p-5 bg-surface flex flex-col gap-2 ${
                  popular
                    ? 'border-2 border-navy-900 dark:border-navy-500'
                    : 'border border-edge'
                }`}
                style={{ boxShadow: popular ? 'var(--pp-shadow-card)' : undefined }}
              >
                {popular && (
                  <span className="text-xs font-semibold uppercase tracking-widest text-navy-700 dark:text-navy-500">
                    Most popular
                  </span>
                )}
                <p className="font-bold text-txt">{tier}</p>
                <p className="text-3xl font-bold text-txt pp-amount">{price}</p>
                <p className="text-sm text-muted">{desc}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-muted mt-4">
            Plans are billed in Naira. Customers pay merchants on X Layer in OKB or USDT0.
          </p>
        </div>
      </section>

      {/* Sign-up / Access */}
      <section id="signup" className="py-16 px-4 sm:px-6 bg-surface border-t border-edge">
        <div className="max-w-md mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted text-center mb-3">
            Get started
          </p>
          <h2 className="text-2xl font-bold text-txt text-center mb-2" style={{ letterSpacing: '-0.02em' }}>
            Merchant dashboard
          </h2>
          <p className="text-muted text-center text-sm mb-6">
            Create a new account or return to an existing one.
          </p>

          {/* Tab switcher */}
          <div className="flex bg-tinted border border-edge rounded-xl p-1 gap-1 mb-6">
            <button
              onClick={() => setMode('create')}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
                mode === 'create'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-muted hover:text-txt'
              }`}
            >
              New account
            </button>
            <button
              onClick={() => setMode('access')}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
                mode === 'access'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-muted hover:text-txt'
              }`}
            >
              Existing account
            </button>
          </div>

          {mode === 'create' ? (
            <form
              onSubmit={handleSubmit}
              className="bg-page border border-edge rounded-2xl p-6 space-y-4"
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
                  placeholder="0x… or XKO…"
                  required
                  mono
                />
                <p className="mt-1 text-xs text-muted">Accepts 0x or XKO prefix — customers will pay to this address</p>
              </div>

              <FieldError message={error} />

              <Button type="submit" variant="primary" fullWidth disabled={loading}>
                {loading ? 'Creating account…' : 'Create merchant account'}
              </Button>
              <p className="text-center text-xs text-muted">
                You&apos;ll get a secret dashboard URL — bookmark it.
              </p>
            </form>
          ) : (
            <form
              onSubmit={handleAccess}
              className="bg-page border border-edge rounded-2xl p-6 space-y-4"
            >
              <div>
                <Label htmlFor="dash-secret">Dashboard URL or secret</Label>
                <Input
                  id="dash-secret"
                  type="text"
                  value={dashSecret}
                  onChange={(e) => setDashSecret(e.target.value)}
                  placeholder="https://…/m/abc123  or just the secret"
                  mono
                />
                <p className="mt-1 text-xs text-muted">
                  Your dashboard URL looks like <span className="font-mono">/m/abc123…</span> — paste the full URL or just the secret part.
                </p>
              </div>

              <FieldError message={accessError} />

              <Button type="submit" variant="primary" fullWidth>
                Go to my dashboard
              </Button>
              <p className="text-center text-xs text-muted">
                No password needed — your secret URL is your key.
              </p>
            </form>
          )}
        </div>
      </section>

      <Footer circuitId={process.env.NEXT_PUBLIC_PAYPROOF_CIRCUIT_ID} />
    </div>
  )
}
