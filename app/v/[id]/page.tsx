'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createPublicClient, http, defineChain, toHex, hexToBytes } from 'viem'
import Logo from '@/components/Logo'
import CopyButton from '@/components/CopyButton'
import StatusBadge from '@/components/StatusBadge'
import Footer from '@/components/Footer'

interface Verification {
  id: string
  status: 'VERIFIED' | 'PENDING' | 'REJECTED' | 'ERROR'
  txHash: string
  inputsByte: number
  outputByte: number | null
  checks: { A: boolean; B: boolean; C: boolean; D: boolean; E: boolean; F: boolean; G: boolean }
  reasons: string[]
  blockNumber: string | null
  receivedBaseUnits: string | null
  processor: string
  circuitId: string
  evalBlock: string | null
  error: string | null
  createdAt: string
  request: {
    ref: string
    amount: string
    asset: string
    note: string | null
    merchant: { name: string; address: string }
  }
}

const CHECK_LABELS: { key: keyof Verification['checks']; label: string }[] = [
  { key: 'A', label: 'Transaction succeeded on-chain' },
  { key: 'B', label: 'Payment went to the right address' },
  { key: 'C', label: 'Amount matches or exceeds requested' },
  { key: 'D', label: 'Correct token / asset' },
  { key: 'E', label: 'Transaction not reused' },
  { key: 'F', label: 'Enough confirmations' },
  { key: 'G', label: 'Transaction is not older than request' },
]

const STATUS_BANNER: Record<string, { bg: string; border: string; icon: string; label: string; sub: string }> = {
  VERIFIED: {
    bg: 'bg-emerald-600',
    border: 'border-emerald-700',
    icon: '✓',
    label: 'VERIFIED',
    sub: 'All 7 checks passed. Circuit confirmed on X Layer.',
  },
  PENDING: {
    bg: 'bg-amber-500',
    border: 'border-amber-600',
    icon: '⏳',
    label: 'PENDING',
    sub: 'Waiting for enough block confirmations.',
  },
  REJECTED: {
    bg: 'bg-red-600',
    border: 'border-red-700',
    icon: '✗',
    label: 'REJECTED',
    sub: 'One or more checks failed.',
  },
  ERROR: {
    bg: 'bg-slate-700',
    border: 'border-slate-800',
    icon: '!',
    label: 'ERROR',
    sub: 'Could not reach the circuit or mirror disagreement.',
  },
}

export default function VerificationPage() {
  const params = useParams<{ id: string }>()
  const [v, setV] = useState<Verification | null>(null)
  const [error, setError] = useState('')
  const [rerunResult, setRerunResult] = useState<string | null>(null)
  const [rerunning, setRerunning] = useState(false)
  const [pollingPending, setPollingPending] = useState(false)

  const explorerBase = process.env.NEXT_PUBLIC_EXPLORER_TX_URL ?? 'https://www.oklink.com/xlayer/tx/'
  const processor = process.env.NEXT_PUBLIC_TAPEOUT_PROCESSOR_ADDRESS
  const circuitId = process.env.NEXT_PUBLIC_PAYPROOF_CIRCUIT_ID
  const rpcUrl = process.env.NEXT_PUBLIC_XLAYER_RPC_URL ?? 'https://rpc.xlayer.tech'

  async function fetchVerification() {
    try {
      const res = await fetch(`/api/verifications/${params.id}`)
      if (!res.ok) { setError('Verification not found'); return }
      const data: Verification = await res.json()
      setV(data)
      return data
    } catch {
      setError('Failed to load verification')
    }
  }

  useEffect(() => {
    fetchVerification().then((data) => {
      if (data?.status === 'PENDING') {
        setPollingPending(true)
        let attempts = 0
        const timer = setInterval(async () => {
          attempts++
          const updated = await fetchVerification()
          if (updated?.status !== 'PENDING' || attempts >= 12) {
            clearInterval(timer)
            setPollingPending(false)
          }
        }, 5000)
        return () => clearInterval(timer)
      }
    })
  }, [params.id])

  async function handleRerun() {
    if (!v || !processor || !circuitId) return
    setRerunning(true)
    setRerunResult(null)
    try {
      const xLayer = defineChain({
        id: 196,
        name: 'X Layer',
        nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
        rpcUrls: { default: { http: [rpcUrl] } },
        blockExplorers: { default: { name: 'OKLink', url: 'https://www.oklink.com/xlayer' } },
      })
      const client = createPublicClient({ chain: xLayer, transport: http(rpcUrl) })
      const result = await client.readContract({
        address: processor as `0x${string}`,
        abi: [{
          name: 'eval', type: 'function', stateMutability: 'view',
          inputs: [{ name: 'id', type: 'uint256' }, { name: 'inputs', type: 'bytes' }],
          outputs: [{ type: 'bytes' }],
        }],
        functionName: 'eval',
        args: [BigInt(circuitId), toHex(v.inputsByte, { size: 1 })],
      })
      const bytes = hexToBytes(result as `0x${string}`)
      const out = bytes[0] ?? 0
      setRerunResult(`0x${out.toString(16).padStart(2, '0')} — bit 0 = ${out & 1} (${(out & 1) === 1 ? 'VALID' : 'INVALID'})`)
    } catch (err) {
      setRerunResult('Error: ' + String(err))
    } finally {
      setRerunning(false)
    }
  }

  if (error) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <p className="text-red-600 font-medium">{error}</p>
    </div>
  )

  if (!v) return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-[#0B1B2B] px-6 py-4"><Logo light /></header>
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-pulse flex flex-col gap-4 w-full max-w-lg px-4">
          <div className="h-32 w-full bg-slate-200 rounded-2xl" />
          <div className="h-20 w-full bg-slate-200 rounded-2xl" />
          <div className="h-48 w-full bg-slate-200 rounded-2xl" />
        </div>
      </div>
    </div>
  )

  const isMock = v.processor === 'mock'
  const banner = STATUS_BANNER[v.status] ?? STATUS_BANNER.ERROR
  const checksTotal = Object.values(v.checks).length
  const checksPassed = Object.values(v.checks).filter(Boolean).length
  const proofUrl = typeof window !== 'undefined' ? window.location.href : ''

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-[#0B1B2B] px-6 py-4">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-4">
          <Logo light />
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Share proof</span>
            <CopyButton text={proofUrl} iconOnly />
          </div>
        </div>
      </header>

      {/* Status banner */}
      <div className={`${banner.bg} border-b-4 ${banner.border} px-6 py-8`}>
        <div className="max-w-lg mx-auto text-center text-white">
          <div className="text-5xl font-black mb-2 leading-none">{banner.icon}</div>
          <div className="text-3xl font-black tracking-wide mb-1">{banner.label}</div>
          <p className="text-white/70 text-sm mb-3">{banner.sub}</p>
          <p className="font-semibold text-lg">
            {v.request.merchant.name} · {v.request.amount} {v.request.asset}
          </p>
          {v.request.note && <p className="text-white/60 text-sm">{v.request.note}</p>}
          <div className="mt-3 inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-sm">
            <span className="font-mono font-bold">{checksPassed}/{checksTotal}</span>
            <span className="text-white/70">checks passed</span>
          </div>
          {pollingPending && (
            <p className="mt-3 text-amber-200 text-sm animate-pulse">
              Waiting for confirmations — checking every 5s…
            </p>
          )}
        </div>
      </div>

      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-4">
        {/* Transaction card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Transaction</p>
          <div className="flex items-center gap-2">
            <a
              href={`${explorerBase}${v.txHash}`}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-xs text-emerald-600 hover:underline truncate flex-1"
            >
              {v.txHash}
            </a>
            <CopyButton text={v.txHash} iconOnly />
          </div>
          {v.blockNumber && (
            <p className="text-xs text-slate-400 mt-1 font-mono">Block #{v.blockNumber}</p>
          )}
          {v.error && (
            <p className="text-xs text-red-600 mt-2 font-mono bg-red-50 border border-red-200 rounded px-2 py-1">{v.error}</p>
          )}
        </div>

        {/* 7 checks */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Verification checks</p>
          <div className="divide-y divide-slate-100">
            {CHECK_LABELS.map(({ key, label }) => {
              const passed = v.checks[key]
              return (
                <div key={key} className="flex items-center gap-3 py-2.5 first:pt-1 last:pb-1">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                      passed ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-500'
                    }`}
                  >
                    {passed ? '✓' : '✗'}
                  </div>
                  <span className={`text-sm ${passed ? 'text-slate-700' : 'text-red-600'}`}>{label}</span>
                  <span className="ml-auto font-mono text-xs text-slate-300">{key}</span>
                </div>
              )
            })}
          </div>
          {v.reasons.length > 0 && (
            <div className="mt-3 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              <p className="text-xs font-semibold text-red-600 uppercase tracking-wide mb-1">Failure reasons</p>
              <ul className="list-disc list-inside space-y-0.5">
                {v.reasons.map((r) => (
                  <li key={r} className="text-xs text-red-700">{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Circuit decision card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Circuit decision</p>

          <div className="flex items-center gap-3 font-mono text-sm mb-4">
            <div className="text-center">
              <p className="text-xs text-slate-400 mb-0.5">inputs</p>
              <span className="bg-slate-100 rounded-lg px-2 py-1 font-bold text-[#0B1B2B]">
                0x{v.inputsByte.toString(16).padStart(2, '0')}
              </span>
            </div>
            <span className="text-slate-300 text-lg">→</span>
            <div className="text-center">
              <p className="text-xs text-slate-400 mb-0.5">output</p>
              <span className="bg-slate-100 rounded-lg px-2 py-1 font-bold text-[#0B1B2B]">
                {v.outputByte != null ? `0x${v.outputByte.toString(16).padStart(2, '0')}` : '—'}
              </span>
            </div>
            <span className="text-slate-300 text-lg">→</span>
            <div className="text-center">
              <p className="text-xs text-slate-400 mb-0.5">decision</p>
              <StatusBadge status={v.status} />
            </div>
          </div>

          {isMock ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-700">
              Mock circuit mode — decision computed locally, not on-chain.
            </div>
          ) : (
            <>
              <div className="text-xs text-slate-400 space-y-0.5 mb-3 font-mono">
                <p>Processor: <span className="text-slate-600">{v.processor}</span></p>
                <p>Circuit ID: <span className="text-slate-600">#{v.circuitId}</span></p>
                {v.evalBlock && <p>Eval at block: <span className="text-slate-600">#{v.evalBlock}</span></p>}
              </div>

              {processor && circuitId ? (
                <div>
                  <button
                    onClick={handleRerun}
                    disabled={rerunning}
                    className="bg-[#0B1B2B] hover:bg-[#060f18] disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-lg transition-colors"
                  >
                    {rerunning ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        Calling circuit…
                      </span>
                    ) : 'Re-run circuit on X Layer'}
                  </button>
                  {rerunResult && (
                    <p className={`mt-2 text-xs font-mono rounded-lg px-3 py-2 border ${
                      rerunResult.includes('VALID') && !rerunResult.includes('INVALID')
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : rerunResult.startsWith('Error')
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}>
                      {rerunResult}
                    </p>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Share */}
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-3">
          <span className="text-xs text-slate-400 flex-1 truncate font-mono">{proofUrl}</span>
          <CopyButton text={proofUrl} label="Copy proof link" />
        </div>
      </main>

      <Footer circuitId={v.circuitId} isMock={isMock} />
    </div>
  )
}
