'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createPublicClient, http, defineChain, toHex, hexToBytes } from 'viem'
import {
  CheckCircle2, XCircle, Clock, AlertCircle,
  ExternalLink, Share2, Loader2,
} from 'lucide-react'
import Logo from '@/components/Logo'
import CopyButton from '@/components/CopyButton'
import StatusBadge from '@/components/StatusBadge'
import Footer from '@/components/Footer'
import ThemeToggle from '@/components/ThemeToggle'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import CheckRow from '@/components/ui/CheckRow'
import HashText from '@/components/ui/HashText'
import Skeleton from '@/components/ui/Skeleton'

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
  { key: 'A', label: 'Transaction found' },
  { key: 'B', label: 'Recipient matches' },
  { key: 'C', label: 'Amount matches' },
  { key: 'D', label: 'Correct token' },
  { key: 'E', label: 'Not used before' },
  { key: 'F', label: 'Confirmed on X Layer' },
  { key: 'G', label: 'Paid after request was created' },
]

type StatusConfig = {
  bg: string
  border: string
  textColor: string
  iconColor: string
  Icon: typeof CheckCircle2
  title: string
  sub: string
}

const STATUS_CONFIG: Record<string, StatusConfig> = {
  VERIFIED: {
    bg: 'bg-verified-bg',
    border: 'border-verified-border',
    textColor: 'text-verified',
    iconColor: 'text-brandgreen',
    Icon: CheckCircle2,
    title: 'Payment verified',
    sub: 'All 7 checks passed. Circuit confirmed on X Layer.',
  },
  PENDING: {
    bg: 'bg-pending-bg',
    border: 'border-pending-border',
    textColor: 'text-pending',
    iconColor: 'text-pending',
    Icon: Clock,
    title: 'Pending confirmation',
    sub: 'Waiting for enough block confirmations.',
  },
  REJECTED: {
    bg: 'bg-rejected-bg',
    border: 'border-rejected-border',
    textColor: 'text-rejected',
    iconColor: 'text-rejected',
    Icon: XCircle,
    title: 'Could not verify',
    sub: 'One or more checks failed.',
  },
  ERROR: {
    bg: 'bg-errorstate-bg',
    border: 'border-errorstate-border',
    textColor: 'text-errorstate',
    iconColor: 'text-errorstate',
    Icon: AlertCircle,
    title: 'Verification error',
    sub: 'Could not reach the circuit or mirror disagreement.',
  },
}

function reasonForKey(key: string, reasons: string[]): string | undefined {
  return reasons.find((r) => r.toLowerCase().includes(
    key === 'A' ? 'transaction' :
    key === 'B' ? 'recipient' :
    key === 'C' ? 'amount' :
    key === 'D' ? 'token' :
    key === 'E' ? 'reuse' :
    key === 'F' ? 'confirm' :
    key === 'G' ? 'fresh' : ''
  ))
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
      const ts = new Date().toLocaleTimeString()
      setRerunResult(`0x${out.toString(16).padStart(2, '0')} · bit 0 = ${out & 1} (${(out & 1) === 1 ? 'valid' : 'invalid'}) · ${ts}`)
    } catch (err) {
      setRerunResult('Error: ' + String(err))
    } finally {
      setRerunning(false)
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

  if (!v) return (
    <div className="min-h-screen bg-page flex flex-col">
      <header className="bg-navy-900 h-14 px-6 flex items-center justify-between">
        <Logo variant="compact" dark height={28} />
        <ThemeToggle className="text-slate-400 hover:text-white hover:bg-white/10" />
      </header>
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-lg space-y-4">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  )

  const isMock = v.processor === 'mock'
  const cfg = STATUS_CONFIG[v.status] ?? STATUS_CONFIG.ERROR
  const StatusIcon = cfg.Icon
  const checksTotal = Object.values(v.checks).length
  const checksPassed = Object.values(v.checks).filter(Boolean).length
  const proofUrl = typeof window !== 'undefined' ? window.location.href : ''

  return (
    <div className="min-h-screen bg-page flex flex-col">
      {/* Header */}
      <header className="bg-navy-900 h-14 px-6 flex items-center">
        <div className="max-w-lg mx-auto w-full flex items-center justify-between gap-4">
          <Logo variant="compact" dark height={28} />
          <div className="flex items-center gap-2">
            <button
              onClick={() => { navigator.clipboard.writeText(proofUrl).catch(() => {}) }}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
            >
              <Share2 size={13} strokeWidth={1.5} />
              Share proof
            </button>
            <ThemeToggle className="text-slate-400 hover:text-white hover:bg-white/10" />
          </div>
        </div>
      </header>

      {/* Status banner */}
      <div className={`${cfg.bg} border-b ${cfg.border} px-6 py-8`}>
        <div className="max-w-lg mx-auto text-center">
          <div className={`mx-auto mb-4 w-14 h-14 rounded-full border-2 ${cfg.border} flex items-center justify-center ${cfg.bg}`}>
            <StatusIcon size={28} strokeWidth={1.5} className={cfg.iconColor} />
          </div>
          <h1 className={`text-2xl font-bold ${cfg.textColor} mb-1`} style={{ letterSpacing: '-0.02em' }}>
            {cfg.title}
          </h1>
          <p className="text-sm text-muted mb-3">{cfg.sub}</p>
          <p className="font-semibold text-txt">
            {v.request.merchant.name} · {v.request.amount} {v.request.asset}
          </p>
          {v.request.note && (
            <p className="text-sm text-muted mt-0.5">{v.request.note}</p>
          )}
          <div className="mt-3 inline-flex items-center gap-2 bg-surface border border-edge rounded-full px-3 py-1 text-sm">
            <span className="font-semibold text-txt pp-amount">{checksPassed}/{checksTotal}</span>
            <span className="text-muted">checks passed</span>
          </div>
          {pollingPending && (
            <div className="mt-3 flex items-center justify-center gap-2 text-sm text-pending">
              <Loader2 size={14} className="animate-spin" />
              Waiting for confirmations — checking every 5 s
            </div>
          )}
        </div>
      </div>

      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-4">

        {/* Transaction */}
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-2">Transaction</p>
          <div className="flex items-center gap-2">
            <HashText
              value={v.txHash}
              start={12}
              end={8}
              href={`${explorerBase}${v.txHash}`}
              showCopy
            />
            <a
              href={`${explorerBase}${v.txHash}`}
              target="_blank"
              rel="noreferrer"
              className="ml-auto text-slate-400 hover:text-navy-900 transition-colors"
              aria-label="View on explorer"
            >
              <ExternalLink size={14} strokeWidth={1.5} />
            </a>
          </div>
          {v.blockNumber && (
            <p className="text-xs text-slate-400 mt-1 font-mono">Block #{v.blockNumber}</p>
          )}
          {v.error && (
            <p className="text-xs text-rejected mt-2 font-mono bg-rejected-bg border border-rejected-border rounded-lg px-2 py-1">
              {v.error}
            </p>
          )}
        </Card>

        {/* 7 checks */}
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-1">Verification checks</p>
          <div className="divide-y divide-slate-100">
            {CHECK_LABELS.map(({ key, label }) => (
              <CheckRow
                key={key}
                passed={v.checks[key]}
                label={label}
                keyLabel={key}
                reason={!v.checks[key] ? reasonForKey(key, v.reasons) : undefined}
              />
            ))}
          </div>
        </Card>

        {/* Circuit decision */}
        <Card tinted className="p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">Circuit decision</p>

          {/* Inputs → output → decision */}
          <div className="flex items-center gap-3 font-mono text-sm mb-4 flex-wrap">
            <div className="text-center">
              <p className="text-xs text-muted mb-0.5">inputs</p>
              <span className="bg-page border border-edge rounded-lg px-2.5 py-1 font-bold text-txt text-sm">
                0x{v.inputsByte.toString(16).padStart(2, '0')}
              </span>
            </div>
            <span className="text-muted text-lg select-none">→</span>
            <div className="text-center">
              <p className="text-xs text-muted mb-0.5">output</p>
              <span className="bg-page border border-edge rounded-lg px-2.5 py-1 font-bold text-txt text-sm">
                {v.outputByte != null ? `0x${v.outputByte.toString(16).padStart(2, '0')}` : '—'}
              </span>
            </div>
            <span className="text-muted text-lg select-none">→</span>
            <div className="text-center">
              <p className="text-xs text-muted mb-0.5">decision</p>
              <StatusBadge status={v.status} />
            </div>
          </div>

          {isMock ? (
            <div className="bg-pending-bg border border-pending-border rounded-xl px-3 py-2 text-xs text-pending">
              Mock circuit mode — decision computed locally, not on-chain.
            </div>
          ) : (
            <>
              <div className="text-xs text-muted space-y-1 mb-3 font-mono">
                <div className="flex gap-2">
                  <span className="text-muted w-24 shrink-0">Processor</span>
                  <HashText value={v.processor} start={8} end={6} showCopy />
                </div>
                <p><span className="text-muted">Circuit ID</span>  #{v.circuitId}</p>
                {v.evalBlock && <p><span className="text-muted">Eval block</span>  #{v.evalBlock}</p>}
              </div>

              {processor && circuitId && (
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleRerun}
                    disabled={rerunning}
                  >
                    {rerunning ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        Calling circuit…
                      </>
                    ) : 'Re-run on X Layer'}
                  </Button>
                  {rerunResult && (
                    <p className={`mt-2 text-xs font-mono rounded-lg px-3 py-2 border ${
                      rerunResult.includes('valid') && !rerunResult.includes('invalid')
                        ? 'bg-verified-bg border-verified-border text-verified'
                        : rerunResult.startsWith('Error')
                          ? 'bg-rejected-bg border-rejected-border text-rejected'
                          : 'bg-errorstate-bg border-errorstate-border text-errorstate'
                    }`}>
                      {rerunResult}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </Card>

        {/* Share proof */}
        <div className="flex items-center gap-2 bg-surface border border-edge rounded-xl px-4 py-3">
          <span className="text-xs text-muted flex-1 truncate font-mono">{proofUrl}</span>
          <CopyButton text={proofUrl} label="Copy proof link" />
        </div>
      </main>

      <Footer circuitId={v.circuitId} isMock={isMock} />
    </div>
  )
}
