'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import CopyButton from '@/components/CopyButton'

interface PayRequest {
  ref: string
  amount: string
  asset: string
  note: string | null
  status: string
  merchant: { name: string; address: string }
}

export default function PayPage() {
  const params = useParams<{ ref: string }>()
  const router = useRouter()
  const ref = params.ref

  const [request, setRequest] = useState<PayRequest | null>(null)
  const [error, setError] = useState('')
  const [txHash, setTxHash] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState('')
  const [qrUrl, setQrUrl] = useState('')
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    fetch(`/api/requests/${ref}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) { setError('Payment request not found'); return }
        setRequest(data)
      })
      .catch(() => setError('Failed to load request'))
  }, [ref])

  useEffect(() => {
    if (!request) return
    const addr = request.merchant.address
    const amount = request.amount
    const asset = request.asset
    import('qrcode').then((QRCode) => {
      QRCode.toDataURL(`${addr}`, { width: 200, margin: 1 }).then(setQrUrl).catch(() => {})
    })
  }, [request])

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
      setVerifyError('Enter a valid transaction hash (0x + 64 hex chars)')
      return
    }
    setVerifyError('')
    setVerifying(true)

    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref, txHash }),
      })
      const data = await res.json()
      if (!res.ok) { setVerifyError(data.error ?? 'Verification failed'); setVerifying(false); return }

      if (data.status === 'PENDING') {
        // Auto-poll every 5s for up to 60s
        let attempts = 0
        pollRef.current = setInterval(async () => {
          attempts++
          try {
            const r2 = await fetch('/api/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ref, txHash }),
            })
            const d2 = await r2.json()
            if (d2.status !== 'PENDING' || attempts >= 12) {
              clearInterval(pollRef.current!)
              router.push(`/v/${d2.id}`)
            }
          } catch { /* keep polling */ }
        }, 5000)
        // navigate to the result page right away with PENDING state
        router.push(`/v/${data.id}`)
      } else {
        router.push(`/v/${data.id}`)
      }
    } catch {
      setVerifyError('Network error — please try again')
      setVerifying(false)
    }
  }

  if (error) return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <p className="text-red-600 font-medium">{error}</p>
    </main>
  )

  if (!request) return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-gray-400 text-sm">Loading…</div>
    </main>
  )

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm mb-4">
          <div className="text-center mb-5">
            <span className="inline-block bg-blue-50 text-blue-700 text-xs font-semibold px-3 py-1 rounded-full mb-3">
              X Layer (chain 196)
            </span>
            <p className="text-gray-500 text-sm">{request.merchant.name} requests</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {request.amount} <span className="text-blue-600">{request.asset}</span>
            </p>
            {request.note && (
              <p className="text-sm text-gray-400 mt-1">{request.note}</p>
            )}
          </div>

          <div className="bg-gray-50 rounded-lg p-3 mb-4">
            <p className="text-xs text-gray-500 mb-1 font-medium">Pay to this address</p>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-gray-800 break-all flex-1">
                {request.merchant.address}
              </span>
              <CopyButton text={request.merchant.address} />
            </div>
          </div>

          {qrUrl && (
            <div className="flex justify-center mb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrUrl} alt="QR code for merchant address" className="w-36 h-36 rounded-lg" />
            </div>
          )}

          {request.status === 'PAID' ? (
            <div className="text-center py-2">
              <span className="inline-block bg-green-100 text-green-700 font-semibold px-4 py-2 rounded-lg text-sm">
                Payment already verified
              </span>
            </div>
          ) : (
            <form onSubmit={handleVerify}>
              <label className="block mb-3">
                <span className="text-sm font-medium text-gray-700 mb-1 block">
                  Paste your transaction hash
                </span>
                <input
                  type="text"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value.trim())}
                  placeholder="0x…"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>
              {verifyError && <p className="text-red-600 text-sm mb-3">{verifyError}</p>}
              <button
                type="submit"
                disabled={verifying || !txHash}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition-colors"
              >
                {verifying ? 'Verifying…' : 'Verify payment'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-gray-400">
          PayProof verifies the actual on-chain transaction, not a screenshot.
        </p>
      </div>
    </main>
  )
}
