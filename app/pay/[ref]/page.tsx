'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Shield } from 'lucide-react'
import { formatAddress } from '@/lib/address'
import Logo from '@/components/Logo'
import CopyButton from '@/components/CopyButton'
import ThemeToggle from '@/components/ThemeToggle'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Input, { Label, FieldError } from '@/components/ui/Input'
import HashText from '@/components/ui/HashText'
import Skeleton from '@/components/ui/Skeleton'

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
  const [addrFmt, setAddrFmt] = useState<'hex' | 'xko'>('hex')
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
      QRCode.toDataURL(request.merchant.address, { width: 180, margin: 1 }).then(setQrUrl).catch(() => {})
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
    <div className="min-h-screen bg-page flex items-center justify-center p-4">
      <div className="text-center">
        <p className="text-rejected font-medium mb-2">{error}</p>
        <a href="/" className="text-sm text-muted hover:text-txt underline underline-offset-2">
          Go home
        </a>
      </div>
    </div>
  )

  if (!request) return (
    <div className="min-h-screen bg-page flex flex-col">
      <header className="bg-navy-900 h-14 px-6 flex items-center justify-between">
        <Logo variant="compact" dark height={28} />
        <ThemeToggle className="text-slate-400 hover:text-white hover:bg-white/10" />
      </header>
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-sm space-y-3">
          <Skeleton className="h-6 w-32 rounded-lg" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-page flex flex-col">
      <header className="bg-navy-900 h-14 px-6 flex items-center">
        <div className="max-w-sm mx-auto w-full flex items-center justify-between">
          <Logo variant="compact" dark height={28} />
          <ThemeToggle className="text-slate-400 hover:text-white hover:bg-white/10" />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <Card className="p-6 mb-4">
            {/* Invoice header */}
            <div className="text-center mb-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3">
                Payment request
              </p>
              <div className="inline-flex items-center gap-2 mb-3">
                <Shield size={18} strokeWidth={1.5} className="text-txt-soft" />
                <span className="font-semibold text-txt">{request.merchant.name}</span>
              </div>
              <div className="mt-1">
                <p className="text-4xl font-bold text-txt pp-amount leading-none">
                  {request.amount}
                </p>
                <p className="text-lg font-semibold text-muted mt-1">{request.asset}</p>
              </div>
              {request.note && (
                <p className="text-sm text-muted mt-2">{request.note}</p>
              )}
            </div>

            {/* Network badge */}
            <div className="flex justify-center mb-4">
              <span className="inline-flex items-center text-xs font-semibold text-txt-soft bg-tinted border border-edge px-3 py-1 rounded-full">
                X Layer · chain 196
              </span>
            </div>

            <hr className="border-edge mb-4" />

            {/* Pay-to address */}
            <div className="bg-page border border-edge rounded-xl p-3 mb-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted">
                  Send to
                </p>
                <button
                  onClick={() => setAddrFmt(f => f === 'hex' ? 'xko' : 'hex')}
                  className="text-xs text-muted hover:text-txt font-medium transition-colors"
                >
                  Show as {addrFmt === 'hex' ? 'XKO' : '0x'}
                </button>
              </div>
              <div className="flex items-start gap-1">
                <span className="font-mono text-xs text-txt-soft break-all flex-1 leading-relaxed">
                  {formatAddress(request.merchant.address, addrFmt)}
                </span>
                <CopyButton text={formatAddress(request.merchant.address, addrFmt)} iconOnly />
              </div>
            </div>

            {/* QR — always on white so the QR module is scannable in both themes */}
            {qrUrl && (
              <div className="flex justify-center mb-4">
                <div className="bg-white p-2 rounded-xl inline-block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt="QR code for merchant address"
                    className="w-28 h-28 block"
                  />
                </div>
              </div>
            )}

            {/* Tx hash + verify */}
            {request.status === 'PAID' ? (
              <div className="text-center py-2">
                <span className="inline-flex items-center gap-2 bg-verified-bg text-verified font-semibold px-4 py-2.5 rounded-xl text-sm border border-verified-border">
                  <span className="w-2 h-2 bg-brandgreen rounded-full" />
                  Payment already verified
                </span>
              </div>
            ) : (
              <form onSubmit={handleVerify}>
                <Label htmlFor="tx-hash">Paste your transaction hash</Label>
                <Input
                  id="tx-hash"
                  type="text"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value.trim())}
                  placeholder="0x…"
                  mono
                  className="mb-1"
                />
                <p className="text-xs text-muted mb-3">
                  After sending, copy the tx hash from your wallet and paste it here.
                </p>
                <FieldError message={verifyError} />
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  disabled={verifying || !txHash}
                  className="mt-3"
                >
                  {verifying ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Verifying…
                    </>
                  ) : 'Verify payment'}
                </Button>
              </form>
            )}
          </Card>

          <p className="text-center text-xs text-muted">
            PayProof reads the actual on-chain transaction — not a screenshot.
          </p>
        </div>
      </main>
    </div>
  )
}
