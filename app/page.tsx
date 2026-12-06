'use client'

import { useState } from 'react'
import { isAddress } from 'viem'
import { useRouter } from 'next/navigation'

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
    <main className="min-h-screen bg-gray-50 flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-4">
          <span className="inline-block bg-blue-600 text-white text-xs font-semibold px-3 py-1 rounded-full tracking-wide uppercase">
            X Layer · TapeOut Circuit
          </span>
        </div>
        <h1 className="text-4xl font-bold text-gray-900 mb-4 leading-tight max-w-lg">
          Stop trusting screenshots.
          <br />
          <span className="text-blue-600">Verify the transaction.</span>
        </h1>
        <p className="text-gray-500 text-lg max-w-md mb-8">
          Merchants: create a pay link. Customers: submit your tx hash.
          PayProof reads the real on-chain transaction — no fakes possible.
        </p>

        {!showForm ? (
          <button
            onClick={() => setShowForm(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3 rounded-lg text-lg transition-colors"
          >
            Start as merchant
          </button>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 w-full max-w-md text-left"
          >
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Create your merchant account</h2>

            <label className="block mb-4">
              <span className="text-sm font-medium text-gray-700 mb-1 block">Business name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Amina Boutique"
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <label className="block mb-4">
              <span className="text-sm font-medium text-gray-700 mb-1 block">Your X Layer receiving address</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value.trim())}
                placeholder="0x…"
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-xs text-gray-400 mt-1 block">Customers will pay to this address</span>
            </label>

            {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg transition-colors"
            >
              {loading ? 'Creating…' : 'Create merchant account'}
            </button>
            <p className="text-xs text-gray-400 mt-3 text-center">
              You&apos;ll get a secret dashboard URL — bookmark it.
            </p>
          </form>
        )}
      </div>

      <div className="bg-white border-t border-gray-200 py-12 px-4">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-xl font-semibold text-gray-900 mb-6 text-center">How it works</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { n: '1', title: 'Merchant creates request', body: 'Set amount and asset, share the pay link + QR code.' },
              { n: '2', title: 'Customer pays on X Layer', body: 'Pay from any wallet, then paste the tx hash.' },
              { n: '3', title: 'Circuit decides', body: 'A public TapeOut circuit checks 7 conditions and returns VERIFIED or REJECTED.' },
            ].map(({ n, title, body }) => (
              <div key={n} className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-600 font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                  {n}
                </div>
                <div>
                  <p className="font-medium text-gray-900 text-sm">{title}</p>
                  <p className="text-gray-500 text-sm mt-0.5">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <footer className="text-center py-4 text-xs text-gray-400 border-t border-gray-100">
        PayProof · Built on X Layer and TapeOut
      </footer>
    </main>
  )
}
