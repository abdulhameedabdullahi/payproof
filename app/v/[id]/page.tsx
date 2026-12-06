'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createPublicClient, http, defineChain, toHex, hexToBytes } from 'viem'
import CopyButton from '@/components/CopyButton'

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

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    VERIFIED: 'bg-green-100 text-green-800 border-green-200',
    PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
    REJECTED: 'bg-red-100 text-red-800 border-red-200',
    ERROR: 'bg-gray-100 text-gray-700 border-gray-200',
  }
  return (
    <span className={`inline-block border px-3 py-1 rounded-full text-sm font-semibold ${styles[status] ?? styles.ERROR}`}>
      {status}
    </span>
  )
}

function CheckRow({ label, passed }: { label: string; passed: boolean }) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-gray-100 last:border-0">
      <span className={`text-lg leading-none ${passed ? 'text-green-500' : 'text-red-400'}`}>
        {passed ? '✓' : '✗'}
      </span>
      <span className={`text-sm ${passed ? 'text-gray-700' : 'text-red-600'}`}>{label}</span>
    </div>
  )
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
      setRerunResult(`Circuit returned 0x${out.toString(16).padStart(2, '0')} — bit 0 = ${out & 1} (${(out & 1) === 1 ? 'VALID' : 'INVALID'})`)
    } catch (err) {
      setRerunResult('Error: ' + String(err))
    } finally {
      setRerunning(false)
    }
  }

  if (error) return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <p className="text-red-600 font-medium">{error}</p>
    </main>
  )
  if (!v) return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-gray-400 text-sm">Loading…</div>
    </main>
  )

  const isMock = v.processor === 'mock'

  return (
    <main className="min-h-screen bg-gray-50 pb-12">
      <div className="max-w-lg mx-auto px-4 pt-8">
        {/* Header */}
        <div className="text-center mb-6">
          <StatusBadge status={v.status} />
          {pollingPending && (
            <p className="text-amber-600 text-sm mt-2 animate-pulse">Waiting for confirmations — checking every 5s…</p>
          )}
          {v.status === 'ERROR' && v.error && (
            <p className="text-gray-500 text-sm mt-2">{v.error}</p>
          )}
          <h1 className="text-lg font-semibold text-gray-900 mt-3">
            {v.request.merchant.name} · {v.request.amount} {v.request.asset}
          </h1>
          {v.request.note && <p className="text-sm text-gray-400">{v.request.note}</p>}
        </div>

        {/* Transaction info */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Transaction</p>
          <div className="flex items-center gap-2">
            <a
              href={`${explorerBase}${v.txHash}`}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-xs text-blue-600 hover:underline truncate flex-1"
            >
              {v.txHash}
            </a>
            <CopyButton text={v.txHash} />
          </div>
          {v.blockNumber && (
            <p className="text-xs text-gray-400 mt-1">Block #{v.blockNumber}</p>
          )}
        </div>

        {/* 7 checks */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Verification checks</p>
          {CHECK_LABELS.map(({ key, label }) => (
            <CheckRow key={key} label={label} passed={v.checks[key]} />
          ))}
        </div>

        {/* Circuit details */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Circuit result</p>
          <div className="flex flex-wrap gap-4 text-sm mb-3">
            <div>
              <span className="text-gray-400 text-xs">Inputs byte</span>
              <p className="font-mono font-medium">0x{v.inputsByte.toString(16).padStart(2, '0')}</p>
            </div>
            <div>
              <span className="text-gray-400 text-xs">Output byte</span>
              <p className="font-mono font-medium">
                {v.outputByte != null ? `0x${v.outputByte.toString(16).padStart(2, '0')}` : '—'}
              </p>
            </div>
          </div>

          {isMock ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
              Mock circuit mode — decision computed locally, not on-chain
            </div>
          ) : (
            <>
              <div className="text-xs text-gray-400 mb-3">
                <p>Processor: <span className="font-mono">{v.processor}</span></p>
                <p>Circuit ID: <span className="font-mono">#{v.circuitId}</span></p>
                {v.evalBlock && <p>Eval at block: <span className="font-mono">#{v.evalBlock}</span></p>}
              </div>

              {processor && circuitId ? (
                <div>
                  <button
                    onClick={handleRerun}
                    disabled={rerunning}
                    className="bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                  >
                    {rerunning ? 'Calling circuit…' : 'Re-run circuit on X Layer'}
                  </button>
                  {rerunResult && (
                    <p className="mt-2 text-xs font-mono text-gray-700 bg-gray-50 border border-gray-200 rounded px-3 py-2">
                      {rerunResult}
                    </p>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>

        {v.reasons.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
            <p className="text-xs font-semibold text-red-600 uppercase tracking-wide mb-2">Reasons</p>
            <ul className="list-disc list-inside space-y-1">
              {v.reasons.map((r) => (
                <li key={r} className="text-sm text-red-700">{r}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Share */}
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-3">
          <span className="text-xs text-gray-500 flex-1 truncate">
            {typeof window !== 'undefined' ? window.location.href : ''}
          </span>
          <CopyButton
            text={typeof window !== 'undefined' ? window.location.href : ''}
            label="Copy proof link"
          />
        </div>
      </div>

      <footer className="text-center mt-8 text-xs text-gray-400">
        {isMock
          ? 'Mock circuit — will use TapeOut circuit on X Layer after tape-out'
          : `Decision made by TapeOut circuit #${v.circuitId} on X Layer`}
      </footer>
    </main>
  )
}
