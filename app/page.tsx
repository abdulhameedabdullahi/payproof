'use client'

import { useState } from 'react'
import { isAddress } from 'viem'
import { useRouter } from 'next/navigation'
import Logo from '@/components/Logo'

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
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
        return
      }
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
      <header className="bg-[#0B1B2B] px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Logo light />
          <button
            onClick={() => {
              setShowForm(true)
              document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="text-sm font-semibold text-white/80 hover:text-white transition-colors"
          >
            Start as merchant →
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-[#0B1B2B] px-6 pb-20 pt-16 text-center">
        <div className="max-w-2xl mx-auto">
          <span className="inline-block bg-emerald-500/20 text-emerald-400 text-xs font-semibold px-3 py-1 rounded-full tracking-widest uppercase mb-6">
            X Layer · TapeOut Circuit · Chain 196
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
            Stop trusting screenshots.
            <br />
            <span className="text-emerald-400">Verify the transaction.</span>
          </h1>
          <p className="text-slate-400 text-lg max-w-lg mx-auto mb-8">
            Merchants create a pay link. Customers submit a tx hash. A public TapeOut circuit
            checks 7 on-chain conditions and returns a tamper-proof VERIFIED badge.
          </p>
          <button
            onClick={() => {
              setShowForm(true)
              setTimeout(() => document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth' }), 50)
            }}
            className="inline-block bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-8 py-3.5 rounded-xl text-lg transition-colors shadow-lg shadow-emerald-500/20"
          >
            Start as merchant — free
          </button>
        </div>
      </section>

      {/* Comparison strip */}
      <section className="bg-slate-100 py-12 px-6">
        <div className="max-w-3xl mx-auto grid sm:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border-2 border-red-300 p-5 relative overflow-hidden">
            <div className="absolute top-3 right-3 bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded">FAKE</div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Screenshot payment</p>
            <div className="blur-[2px] opacity-60 select-none">
              <div className="h-4 w-32 bg-slate-200 rounded mb-2" />
              <div className="h-8 w-24 bg-green-200 rounded mb-2" />
              <div className="h-3 w-48 bg-slate-100 rounded" />
            </div>
            <p className="text-xs text-red-600 mt-3 font-medium">Anyone can fake a screenshot in 30 seconds.</p>
          </div>
          <div className="bg-white rounded-2xl border-2 border-emerald-400 p-5">
            <div className="absolute top-3 right-3" />
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">PayProof verification</p>
            <div className="space-y-1.5">
              {['tx_success', 'recipient_ok', 'amount_ok', 'token_ok', 'not_reused', 'confirmed', 'fresh'].map((c) => (
                <div key={c} className="flex items-center gap-2 text-xs text-emerald-700">
                  <span className="w-4 h-4 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 font-bold text-[10px]">✓</span>
                  <span className="font-mono">{c}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-emerald-700 mt-3 font-medium">On-chain proof — circuit result, not an opinion.</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 px-6">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-[#0B1B2B] text-center mb-10">How it works</h2>
          <div className="grid sm:grid-cols-3 gap-8">
            {[
              {
                n: '1',
                icon: '🔗',
                title: 'Create a pay link',
                body: 'Set the amount and asset. Share the URL and QR code with your customer.',
              },
              {
                n: '2',
                icon: '💸',
                title: 'Customer pays on X Layer',
                body: 'They send from any wallet, then paste the transaction hash into your pay page.',
              },
              {
                n: '3',
                icon: '✅',
                title: 'Circuit decides',
                body: 'A TapeOut AND circuit checks all 7 conditions on-chain. No circuit = no VERIFIED.',
              },
            ].map(({ n, icon, title, body }) => (
              <div key={n} className="flex flex-col items-center text-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-[#0B1B2B] text-2xl flex items-center justify-center shadow-md">
                  {icon}
                </div>
                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center">
                  {n}
                </div>
                <p className="font-semibold text-[#0B1B2B]">{title}</p>
                <p className="text-slate-500 text-sm">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Powered by strip */}
      <section className="bg-[#0B1B2B] py-6 px-6">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500 font-medium tracking-widest uppercase">
          <span>X Layer (chain 196)</span>
          <span className="text-slate-700">·</span>
          <span>TapeOut Circuits</span>
          <span className="text-slate-700">·</span>
          <span>viem</span>
          <span className="text-slate-700">·</span>
          <span>Next.js 15</span>
          <span className="text-slate-700">·</span>
          <span>Prisma</span>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-16 px-6 bg-slate-50">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-[#0B1B2B] text-center mb-2">Simple pricing</h2>
          <p className="text-slate-500 text-center mb-10">No hidden fees. No subscription traps.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { tier: 'Free', price: '$0', desc: 'Up to 10 verifications/mo', highlight: false },
              { tier: 'Starter', price: '$9', desc: 'Up to 200 verifications/mo', highlight: false },
              { tier: 'Business', price: '$49', desc: 'Unlimited verifications', highlight: true },
              { tier: 'API', price: 'Custom', desc: 'White-label + raw API access', highlight: false },
            ].map(({ tier, price, desc, highlight }) => (
              <div
                key={tier}
                className={`rounded-2xl p-5 border-2 flex flex-col gap-2 ${
                  highlight
                    ? 'bg-[#0B1B2B] border-emerald-500 text-white shadow-xl'
                    : 'bg-white border-slate-200 text-[#0B1B2B]'
                }`}
              >
                {highlight && (
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Most popular</span>
                )}
                <p className="font-bold text-lg">{tier}</p>
                <p className={`text-3xl font-black ${highlight ? 'text-white' : 'text-[#0B1B2B]'}`}>{price}</p>
                <p className={`text-sm ${highlight ? 'text-slate-400' : 'text-slate-500'}`}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sign-up */}
      <section id="signup" className="py-16 px-6 bg-white">
        <div className="max-w-md mx-auto text-center">
          <h2 className="text-2xl font-bold text-[#0B1B2B] mb-2">Get started in 30 seconds</h2>
          <p className="text-slate-500 mb-8">Create a merchant account. You&apos;ll get a secret dashboard URL — bookmark it.</p>

          {!showForm ? (
            <button
              onClick={() => setShowForm(true)}
              className="bg-emerald-500 hover:bg-emerald-400 text-white font-bold px-8 py-3.5 rounded-xl text-lg transition-colors"
            >
              Create merchant account
            </button>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-left"
            >
              <label className="block mb-4">
                <span className="text-sm font-medium text-slate-700 mb-1 block">Business name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amina Boutique"
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </label>

              <label className="block mb-4">
                <span className="text-sm font-medium text-slate-700 mb-1 block">Your X Layer receiving address</span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value.trim())}
                  placeholder="0x…"
                  required
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
                <span className="text-xs text-slate-400 mt-1 block">Customers will pay to this address</span>
              </label>

              {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors"
              >
                {loading ? 'Creating…' : 'Create merchant account →'}
              </button>
            </form>
          )}
        </div>
      </section>

      <footer className="bg-[#0B1B2B] py-6 px-6 mt-auto">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <Logo size={20} light />
          <span>PayProof · Built on X Layer and TapeOut · © 2026</span>
        </div>
      </footer>
    </div>
  )
}
