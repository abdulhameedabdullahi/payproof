'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Logo from '@/components/Logo'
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
    import('qrcode').then((QRCode) => {
      QRCode.toDataURL(request.merchant.address, { width: 200, margin: 1 }).then(setQrUrl).catch(() => {})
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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <p className="text-red-600 font-medium">{error}</p>
    </div>
  )

  if (!request) return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-[#0B1B2B] px-6 py-4">
        <Logo light />
      </header>
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center gap-4 w-80">
          <div className="h-8 w-32 bg-slate-200 rounded" />
          <div className="h-32 w-full bg-slate-200 rounded-2xl" />
          <div className="h-10 w-full bg-slate-200 rounded-xl" />
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-[#0B1B2B] px-6 py-4">
        <div className="max-w-sm mx-auto">
          <Logo light />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-4">
            {/* Invoice header */}
            <div className="text-center mb-5">
              <span className="inline-block bg-[#0B1B2B] text-emerald-400 text-xs font-semibold px-3 py-1 rounded-full mb-3">
                X Layer · chain 196
              </span>
              <p className="text-slate-500 text-sm">{request.merchant.name} requests</p>
              <p className="text-4xl font-black text-[#0B1B2B] mt-1 leading-none">
                {request.amount}
              </p>
              <p className="text-emerald-600 font-bold text-lg">{request.asset}</p>
              {request.note && (
                <p className="text-sm text-slate-400 mt-2">{request.note}</p>
              )}
            </div>

            {/* Pay-to address */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Pay to this address</p>
              <div className="flex items-center gap-1">
                <span className="font-mono text-xs text-slate-700 break-all flex-1 leading-relaxed">
                  {request.merchant.address}
                </span>
                <CopyButton text={request.merchant.address} iconOnly />
              </div>
            </div>

            {/* QR */}
            {qrUrl && (
              <div className="flex justify-center mb-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrUrl} alt="QR code for merchant address" className="w-36 h-36 rounded-xl border border-slate-100" />
              </div>
            )}

            {/* Tx hash + verify */}
            {request.status === 'PAID' ? (
              <div className="text-center py-2">
                <span className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 font-semibold px-4 py-2.5 rounded-xl text-sm border border-emerald-200">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full" />
                  Payment already verified
                </span>
              </div>
            ) : (
              <form onSubmit={handleVerify}>
                <label className="block mb-3">
                  <span className="text-sm font-medium text-slate-700 mb-1 block">
                    Paste your transaction hash
                  </span>
                  <input
                    type="text"
                    value={txHash}
                    onChange={(e) => setTxHash(e.target.value.trim())}
                    placeholder="0x…"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  />
                </label>
                {verifyError && <p className="text-red-600 text-sm mb-3">{verifyError}</p>}
                <button
                  type="submit"
                  disabled={verifying || !txHash}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors"
                >
                  {verifying ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Verifying…
                    </span>
                  ) : 'Verify payment'}
                </button>
              </form>
            )}
          </div>

          <p className="text-center text-xs text-slate-400">
            PayProof reads the actual on-chain transaction — not a screenshot.
          </p>
        </div>
      </main>
    </div>
  )
}
