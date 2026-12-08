'use client'

/**
 * One-time Cerebr tape-out page.
 * Guards behind NEXT_PUBLIC_ENABLE_TAPEOUT=true — keep it unset in Vercel.
 * Uses the browser wallet (OKX Wallet first, then MetaMask) via viem custom transport.
 * Never asks for or stores a private key.
 *
 * ABIs confirmed by scripts/find-selectors.ts:
 *   circuits    → tapeout(bytes,uint32,uint32), TAPEOUT_FEE(), nextId(), netlist(), ownerOf(), eval()
 *   transistors → mint(uint256,uint256), mintPrice(), protocolFee(), balanceOf(address,uint256),
 *                 isApprovedForAll(address,address), setApprovalForAll(address,bool)
 *   errors (OZ) → ERC1155InsufficientBalance, ERC1155MissingApprovalForAll, ERC1155InvalidReceiver
 */

import { useState, useRef } from 'react'
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  defineChain,
  formatEther,
  hexToBytes,
  type Hex,
  type EIP1193Provider,
} from 'viem'
import { AlertCircle, ExternalLink, Loader2, Copy, Check } from 'lucide-react'
import Logo from '@/components/Logo'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'

// ── Constants ─────────────────────────────────────────────────────────────────

const PROCESSOR   = '0xB04EB79D1A5EECaabAAfF7B77d7c27578EE693FF' as const
const TRANSISTORS = '0x84b5a5c6fE305319458113b87c09a2A241427D2D' as const
// 12-gate 7-input AND netlist from circuit/build_netlist.py
const NETLIST = '0x00000002000003000000090000090000000a0000040000000b00000b0000000c0000050000000d00000d0000000e0000060000000f00000f00000010000007000000110000110000001200000800000013000013' as const
const OKLINK   = 'https://www.oklink.com/xlayer/tx/'
// ERC-721 Transfer(address indexed,address indexed,uint256 indexed)
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef' as const

// ── Chain ────────────────────────────────────────────────────────────────────

const xLayer = defineChain({
  id: 196,
  name: 'X Layer',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.xlayer.tech'] } },
  blockExplorers: { default: { name: 'OKLink', url: 'https://www.oklink.com/xlayer' } },
})

// Singleton public client (no account needed)
const PC = createPublicClient({ chain: xLayer, transport: http('https://rpc.xlayer.tech') })

// ── ABIs (confirmed by find-selectors.ts) ────────────────────────────────────

const circuitsAbi = [
  // OpenZeppelin ERC1155 errors — enables decoded reverts in simulateContract
  { type: 'error', name: 'ERC1155InsufficientBalance',
    inputs: [
      { name: 'sender',  type: 'address' },
      { name: 'balance', type: 'uint256' },
      { name: 'needed',  type: 'uint256' },
      { name: 'tokenId', type: 'uint256' },
    ]},
  { type: 'error', name: 'ERC1155MissingApprovalForAll',
    inputs: [{ name: 'operator', type: 'address' }, { name: 'owner', type: 'address' }]},
  { type: 'error', name: 'ERC1155InvalidReceiver',
    inputs: [{ name: 'receiver', type: 'address' }]},
  { name: 'eval', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }, { name: 'inputs', type: 'bytes' }],
    outputs: [{ type: 'bytes' }] },
  { name: 'tapeout', type: 'function', stateMutability: 'payable',
    inputs: [
      { name: 'netlist', type: 'bytes' },
      { name: 'nIn',     type: 'uint32' },
      { name: 'nOut',    type: 'uint32' },
    ],
    outputs: [] },
  { name: 'TAPEOUT_FEE', type: 'function', stateMutability: 'view',
    inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'nextId', type: 'function', stateMutability: 'view',
    inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'netlist', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }], outputs: [{ type: 'bytes' }] },
  { name: 'ownerOf', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }], outputs: [{ type: 'address' }] },
] as const

const transistorsAbi = [
  // OpenZeppelin ERC1155 errors — enables decoded reverts in simulateContract
  { type: 'error', name: 'ERC1155InsufficientBalance',
    inputs: [
      { name: 'sender',  type: 'address' },
      { name: 'balance', type: 'uint256' },
      { name: 'needed',  type: 'uint256' },
      { name: 'tokenId', type: 'uint256' },
    ]},
  { type: 'error', name: 'ERC1155MissingApprovalForAll',
    inputs: [{ name: 'operator', type: 'address' }, { name: 'owner', type: 'address' }]},
  { type: 'error', name: 'ERC1155InvalidReceiver',
    inputs: [{ name: 'receiver', type: 'address' }]},
  { name: 'mint', type: 'function', stateMutability: 'payable',
    inputs: [{ name: 'id', type: 'uint256' }, { name: 'amount', type: 'uint256' }],
    outputs: [] },
  { name: 'mintPrice',   type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'protocolFee', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  // balanceOf selector is 0x00fdd58e — optimiser emits PUSH3 not PUSH4, so
  // find-selectors.ts reported ✗, but the function works fine when called.
  { name: 'balanceOf', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }, { name: 'id', type: 'uint256' }],
    outputs: [{ type: 'uint256' }] },
  { name: 'isApprovedForAll', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }, { name: 'operator', type: 'address' }],
    outputs: [{ type: 'bool' }] },
  { name: 'setApprovalForAll', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: 'operator', type: 'address' }, { name: 'approved', type: 'bool' }],
    outputs: [] },
] as const

// ── Window type extension ─────────────────────────────────────────────────────

declare global {
  interface Window {
    ethereum?:   EIP1193Provider
    okxwallet?:  EIP1193Provider
  }
}

// ── Error decoding helpers ────────────────────────────────────────────────────

type ViemRevertError = Error & {
  cause?: Error & {
    data?: { errorName?: string; args?: readonly unknown[] }
    reason?: string
  }
  shortMessage?: string
}

function formatRevertError(e: unknown): string {
  if (!(e instanceof Error)) return String(e)
  const err = e as ViemRevertError
  if (err.cause?.data?.errorName) {
    const { errorName, args } = err.cause.data
    const argStr = args && args.length > 0
      ? args.map(a => typeof a === 'bigint' ? a.toString() : String(a)).join(', ')
      : ''
    return `${errorName}(${argStr})`
  }
  if (err.cause?.reason) return err.cause.reason
  if (err.shortMessage) return err.shortMessage
  return e.message
}

function isErrorName(e: unknown, name: string): boolean {
  const err = e as ViemRevertError
  return err?.cause?.data?.errorName === name
}

// ── Small helpers ────────────────────────────────────────────────────────────

function TxLink({ hash }: { hash: string }) {
  return (
    <a
      href={`${OKLINK}${hash}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-mono text-xs text-txt-soft hover:text-txt underline underline-offset-2 break-all"
    >
      {hash.slice(0, 10)}…{hash.slice(-8)}
      <ExternalLink size={11} strokeWidth={1.5} className="shrink-0" />
    </a>
  )
}

function StepBadge({ n, done, error }: { n: number; done: boolean; error?: boolean }) {
  return (
    <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
      error ? 'bg-rejected-bg text-rejected border border-rejected-border' :
      done  ? 'bg-verified-bg text-verified border border-verified-border' :
              'bg-tinted text-txt-soft border border-edge'
    }`}>
      {error ? '!' : done ? '✓' : n}
    </div>
  )
}

function CopyableCode({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  function copy() {
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) })
  }
  return (
    <div className="relative bg-navy-900 rounded-xl p-4 font-mono text-xs text-muted">
      <button
        onClick={copy}
        className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-white transition-colors"
        title="Copy"
      >
        {copied ? <Check size={13} strokeWidth={2} className="text-brandgreen" /> : <Copy size={13} strokeWidth={1.5} />}
      </button>
      {text.split('\n').map((line, i) => <p key={i}>{line}</p>)}
    </div>
  )
}

// ── Guard ─────────────────────────────────────────────────────────────────────

export default function TapeOutPage() {
  if (process.env.NEXT_PUBLIC_ENABLE_TAPEOUT !== 'true') {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <p className="text-xs text-muted">Set <code className="font-mono">NEXT_PUBLIC_ENABLE_TAPEOUT=true</code> to enable this page.</p>
      </div>
    )
  }
  return <TapeOutInner />
}

// ── Main component ────────────────────────────────────────────────────────────

function TapeOutInner() {
  // ── state ─────────────────────────────────────────────────────────────────
  const [account,  setAccount]  = useState<`0x${string}` | null>(null)
  const [okbBal,   setOkbBal]   = useState<bigint | null>(null)

  const [mintPrice,    setMintPrice]    = useState<bigint | null>(null)
  const [protocolFee,  setProtocolFee]  = useState<bigint | null>(null)
  const [tapeoutFee,   setTapeoutFee]   = useState<bigint | null>(null)
  const [nandBal,      setNandBal]      = useState<bigint | null>(null)
  const [nandUnknown,  setNandUnknown]  = useState(false)

  const [mintSimMsg,       setMintSimMsg]       = useState<string | null>(null)
  const [mintHash,         setMintHash]         = useState<string | null>(null)
  const [mintSkipped,      setMintSkipped]      = useState(false)
  const [nandBalAfterMint, setNandBalAfterMint] = useState<bigint | null>(null)

  const [approvalHash, setApprovalHash] = useState<string | null>(null)
  const [approvalDone, setApprovalDone] = useState(false)
  const [tapeoutHash,  setTapeoutHash]  = useState<string | null>(null)
  const [simMsg,       setSimMsg]       = useState<string | null>(null)
  const [circuitId,    setCircuitId]    = useState<bigint | null>(null)
  const [nlVerified,   setNlVerified]   = useState<boolean | null>(null)
  const [ownerOk,      setOwnerOk]      = useState<boolean | null>(null)
  const [ev7f,         setEv7f]         = useState<{ out: number; pass: boolean } | null>(null)
  const [ev7b,         setEv7b]         = useState<{ out: number; pass: boolean } | null>(null)

  const [step,    setStep]    = useState(0)  // completed steps: 0=nothing, 1=connected …
  const [loading, setLoading] = useState(false)
  const [err,     setErr]     = useState<string | null>(null)

  const walletRef = useRef<ReturnType<typeof createWalletClient> | null>(null)

  // ── generic error wrapper ──────────────────────────────────────────────────
  async function run(fn: () => Promise<void>) {
    setErr(null)
    setLoading(true)
    try { await fn() }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
    finally   { setLoading(false) }
  }

  // ── step 1: connect wallet ─────────────────────────────────────────────────
  async function connect() {
    await run(async () => {
      const provider = window.okxwallet ?? window.ethereum
      if (!provider) throw new Error('No wallet detected. Install OKX Wallet or MetaMask.')

      const wallet = createWalletClient({ chain: xLayer, transport: custom(provider) })
      walletRef.current = wallet

      const addrs = await wallet.requestAddresses()
      if (!addrs[0]) throw new Error('Wallet returned no accounts.')
      const addr = addrs[0]

      // Try switch; if chain isn't registered, add it first
      try {
        await wallet.switchChain({ id: 196 })
      } catch {
        try {
          await wallet.addChain({ chain: xLayer })
          await wallet.switchChain({ id: 196 })
        } catch { /* some wallets auto-switch after addChain */ }
      }

      const bal = await PC.getBalance({ address: addr })
      setAccount(addr)
      setOkbBal(bal)
      setStep(1)
    })
  }

  // ── step 2: read prices ────────────────────────────────────────────────────
  async function readPrices() {
    await run(async () => {
      if (!account) throw new Error('Connect wallet first.')

      const [mp, pf, tf] = await Promise.all([
        PC.readContract({ address: TRANSISTORS, abi: transistorsAbi, functionName: 'mintPrice'   }),
        PC.readContract({ address: TRANSISTORS, abi: transistorsAbi, functionName: 'protocolFee' }),
        PC.readContract({ address: PROCESSOR,   abi: circuitsAbi,    functionName: 'TAPEOUT_FEE' }),
      ])

      setMintPrice(mp as bigint)
      setProtocolFee(pf as bigint)
      setTapeoutFee(tf as bigint)

      // balanceOf selector 0x00fdd58e — works despite PUSH3 optimisation in bytecode
      try {
        const bal = await PC.readContract({
          address: TRANSISTORS, abi: transistorsAbi,
          functionName: 'balanceOf', args: [account, 0n],
        })
        setNandBal(bal as bigint)
        setNandUnknown(false)
      } catch {
        setNandBal(null)
        setNandUnknown(true)
      }

      setStep(2)
    })
  }

  // ── step 3: mint 12 NAND ──────────────────────────────────────────────────
  async function mintNand() {
    await run(async () => {
      const wallet = walletRef.current
      if (!wallet || !account || mintPrice === null || protocolFee === null)
        throw new Error('Prices not read yet.')

      // Skip only if we already have enough — no supply-cap override
      if (nandBal !== null && nandBal >= 12n) {
        setMintSkipped(true)
        setStep(3)
        return
      }

      const mintValue = 12n * mintPrice + protocolFee

      // Simulate first to get a decoded revert reason if it fails
      setMintSimMsg(null)
      try {
        await PC.simulateContract({
          account,
          address: TRANSISTORS,
          abi: transistorsAbi,
          functionName: 'mint',
          args: [0n, 12n],
          value: mintValue,
        })
        setMintSimMsg('✓ Simulation passed')
      } catch (simErr) {
        const reason = formatRevertError(simErr)
        setMintSimMsg(`✗ Simulation failed: ${reason}`)
        throw new Error(`Mint simulation failed: ${reason}`)
      }

      const hash = await wallet.writeContract({
        account,
        chain: xLayer,
        address: TRANSISTORS,
        abi: transistorsAbi,
        functionName: 'mint',
        args: [0n, 12n],
        value: mintValue,
      })
      setMintHash(hash)
      await PC.waitForTransactionReceipt({ hash })

      // Re-read balance to confirm receipt
      try {
        const bal = await PC.readContract({
          address: TRANSISTORS, abi: transistorsAbi,
          functionName: 'balanceOf', args: [account, 0n],
        })
        setNandBalAfterMint(bal as bigint)
      } catch {
        // balanceOf call failed — proceed; the tx receipt is proof enough
      }

      setStep(3)
    })
  }

  // ── step 4: simulate + tapeout ────────────────────────────────────────────
  async function tapeOut() {
    await run(async () => {
      const wallet = walletRef.current
      if (!wallet || !account || tapeoutFee === null) throw new Error('Not ready.')

      setSimMsg(null)
      const fee = tapeoutFee

      async function simulateTapeout() {
        await PC.simulateContract({
          account,
          address: PROCESSOR,
          abi: circuitsAbi,
          functionName: 'tapeout',
          args: [NETLIST, 7, 1],
          value: fee,
        })
      }

      // First simulation attempt
      try {
        await simulateTapeout()
        setSimMsg('✓ Simulation passed — no revert expected')
      } catch (simErr) {
        if (isErrorName(simErr, 'ERC1155MissingApprovalForAll')) {
          // Check whether approval is missing and fix it
          setSimMsg('⚠ Simulation: ERC1155MissingApprovalForAll — checking isApprovedForAll…')

          const isApproved = await PC.readContract({
            address: TRANSISTORS,
            abi: transistorsAbi,
            functionName: 'isApprovedForAll',
            args: [account, PROCESSOR],
          })

          if (!isApproved) {
            setSimMsg('⚠ Approval missing — sending setApprovalForAll(circuits, true)…')
            const appHash = await wallet.writeContract({
              account,
              chain: xLayer,
              address: TRANSISTORS,
              abi: transistorsAbi,
              functionName: 'setApprovalForAll',
              args: [PROCESSOR, true],
            })
            setApprovalHash(appHash)
            await PC.waitForTransactionReceipt({ hash: appHash })
            setApprovalDone(true)
          }

          // Re-simulate after approval
          try {
            await simulateTapeout()
            setSimMsg('✓ Simulation passed after approval — no revert expected')
          } catch (simErr2) {
            const reason = formatRevertError(simErr2)
            setSimMsg(`✗ Simulation still failed after approval: ${reason}`)
            throw new Error(`eth_call simulation failed — not sending tx: ${reason}`)
          }
        } else {
          const reason = formatRevertError(simErr)
          setSimMsg(`✗ Simulation FAILED: ${reason}`)
          throw new Error(`eth_call simulation failed — not sending tx: ${reason}`)
        }
      }

      const hash = await wallet.writeContract({
        account,
        chain: xLayer,
        address: PROCESSOR,
        abi: circuitsAbi,
        functionName: 'tapeout',
        args: [NETLIST, 7, 1],
        value: fee,
      })
      setTapeoutHash(hash)

      const receipt = await PC.waitForTransactionReceipt({ hash })

      // ── extract circuit ID ───────────────────────────────────────────────
      let id: bigint | null = null

      // Primary: ERC-721 Transfer(from=0, to=me, tokenId) in topics
      const mintLog = receipt.logs.find(log =>
        log.address.toLowerCase() === PROCESSOR.toLowerCase() &&
        log.topics[0] === TRANSFER_TOPIC &&
        log.topics[1] === '0x0000000000000000000000000000000000000000000000000000000000000000'
      )
      if (mintLog?.topics[3]) {
        id = BigInt(mintLog.topics[3])
      }
      // Some contracts emit tokenId in data instead of topics
      if (id === null && mintLog?.data && mintLog.data.length >= 66) {
        id = BigInt('0x' + mintLog.data.slice(2, 66))
      }

      // Fallback: nextId() (returns highest existing ID, which is ours)
      if (id === null) {
        id = await PC.readContract({ address: PROCESSOR, abi: circuitsAbi, functionName: 'nextId' }) as bigint
      }

      setCircuitId(id)

      // Verify netlist(id) == NETLIST
      try {
        const stored = await PC.readContract({
          address: PROCESSOR, abi: circuitsAbi, functionName: 'netlist', args: [id],
        }) as Hex
        setNlVerified(stored.toLowerCase() === NETLIST.toLowerCase())
      } catch { setNlVerified(null) }

      // Verify ownerOf(id) == account
      try {
        const owner = await PC.readContract({
          address: PROCESSOR, abi: circuitsAbi, functionName: 'ownerOf', args: [id],
        }) as `0x${string}`
        setOwnerOk(owner.toLowerCase() === account.toLowerCase())
      } catch { setOwnerOk(null) }

      setStep(4)
    })
  }

  // ── step 5: eval checks ───────────────────────────────────────────────────
  async function runEval() {
    await run(async () => {
      if (!circuitId) throw new Error('No circuit ID.')

      const evalAbi = [{ name: 'eval', type: 'function', stateMutability: 'view',
        inputs: [{ name: 'id', type: 'uint256' }, { name: 'inputs', type: 'bytes' }],
        outputs: [{ type: 'bytes' }] }] as const

      const r7f = await PC.readContract({ address: PROCESSOR, abi: evalAbi, functionName: 'eval', args: [circuitId, '0x7f'] })
      const b7f = hexToBytes(r7f as Hex)
      setEv7f({ out: b7f[0] ?? 0, pass: b7f[0] === 0x01 })

      const r7b = await PC.readContract({ address: PROCESSOR, abi: evalAbi, functionName: 'eval', args: [circuitId, '0x7b'] })
      const b7b = hexToBytes(r7b as Hex)
      setEv7b({ out: b7b[0] ?? 0, pass: b7b[0] === 0x00 })

      setStep(5)
    })
  }

  // ── derived values ────────────────────────────────────────────────────────
  const needMint   = nandBal === null ? true : nandBal < 12n
  const mintCost   = mintPrice !== null && protocolFee !== null ? 12n * mintPrice + protocolFee : null
  const totalCost  = mintCost !== null && tapeoutFee !== null
    ? (needMint ? mintCost + tapeoutFee : tapeoutFee)
    : null
  const balanceLow = okbBal !== null && totalCost !== null && okbBal < totalCost

  const envText = circuitId !== null ? [
    `TAPEOUT_PROCESSOR_ADDRESS=${PROCESSOR}`,
    `PAYPROOF_CIRCUIT_ID=${circuitId}`,
    `NEXT_PUBLIC_TAPEOUT_PROCESSOR_ADDRESS=${PROCESSOR}`,
    `NEXT_PUBLIC_PAYPROOF_CIRCUIT_ID=${circuitId}`,
    `CIRCUIT_MODE=onchain`,
    `NEXT_PUBLIC_CIRCUIT_MODE=onchain`,
  ].join('\n') : ''

  const evalAllPass = ev7f?.pass === true && ev7b?.pass === true

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-page flex flex-col">
      <header className="bg-navy-900 px-6 h-14 flex items-center">
        <div className="max-w-2xl mx-auto w-full flex items-center justify-between">
          <Logo variant="compact" dark height={28} />
          <span className="text-xs font-semibold tracking-widest uppercase text-muted">
            Circuit tape-out
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8">
        <div className="mb-7">
          <h1 className="text-2xl font-bold text-txt mb-2">Cerebr tape-out</h1>
          <p className="text-sm text-muted leading-relaxed">
            One-time operation. Mints 12 NAND transistors from the Cerebr transistors contract,
            then tapes out the 7-input AND circuit on X Layer (chain 196). Uses OKX Wallet or
            MetaMask via EIP-1193 — no private key ever needed.
          </p>
        </div>

        <div className="space-y-4">

          {/* Error banner */}
          {err && (
            <div className="flex gap-2.5 bg-rejected-bg border border-rejected-border rounded-xl p-4">
              <AlertCircle size={15} strokeWidth={1.5} className="text-rejected shrink-0 mt-0.5" />
              <p className="text-sm text-rejected font-mono break-all">{err}</p>
            </div>
          )}

          {/* ── Step 1: connect ────────────────────────────────────────── */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5 mb-4">
              <StepBadge n={1} done={step >= 1} />
              <h2 className="font-semibold text-txt">Connect wallet</h2>
            </div>

            {account && (
              <div className="mb-4 space-y-2 text-sm">
                <div className="flex items-start gap-3">
                  <span className="text-muted w-24 shrink-0 pt-0.5">Address</span>
                  <code className="font-mono text-xs text-txt bg-tinted px-2 py-1 rounded-lg break-all">{account}</code>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-muted w-24 shrink-0">OKB balance</span>
                  <span className="font-semibold text-txt pp-amount">{formatEther(okbBal ?? 0n)} OKB</span>
                </div>
              </div>
            )}

            {step < 1 && (
              <Button variant="primary" size="md" onClick={connect} disabled={loading}>
                {loading ? <><Loader2 size={14} className="animate-spin" />Connecting…</> : 'Connect wallet'}
              </Button>
            )}
          </Card>

          {/* ── Step 2: read prices ────────────────────────────────────── */}
          {step >= 1 && (
            <Card className="p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <StepBadge n={2} done={step >= 2} />
                <h2 className="font-semibold text-txt">Read prices and balances</h2>
              </div>

              {step >= 2 && mintPrice !== null && (
                <div className="mb-4 space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">mintPrice (per NAND)</span>
                    <span className="font-mono text-txt pp-amount">{formatEther(mintPrice)} OKB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">protocolFee (mint)</span>
                    <span className="font-mono text-txt pp-amount">{formatEther(protocolFee ?? 0n)} OKB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">TAPEOUT_FEE</span>
                    <span className="font-mono text-txt pp-amount">{formatEther(tapeoutFee ?? 0n)} OKB</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Your NAND balance</span>
                    <span className="font-mono text-txt pp-amount">
                      {nandUnknown ? 'unknown (will mint)' : `${nandBal?.toString() ?? '0'} gates`}
                    </span>
                  </div>
                  <hr className="border-edge my-1" />
                  <div className="flex justify-between font-semibold">
                    <span className="text-txt-soft">Total OKB needed</span>
                    <span className="text-txt pp-amount">
                      {totalCost !== null ? `${formatEther(totalCost)} OKB` : '—'}
                    </span>
                  </div>
                  {balanceLow && (
                    <p className="text-xs text-rejected font-semibold mt-1">
                      Insufficient balance — you have {formatEther(okbBal ?? 0n)} OKB but need {formatEther(totalCost ?? 0n)} OKB.
                      Top up your wallet before proceeding.
                    </p>
                  )}
                </div>
              )}

              {step === 1 && (
                <Button variant="primary" size="md" onClick={readPrices} disabled={loading}>
                  {loading ? <><Loader2 size={14} className="animate-spin" />Reading…</> : 'Read prices'}
                </Button>
              )}
            </Card>
          )}

          {/* ── Step 3: mint NAND ──────────────────────────────────────── */}
          {step >= 2 && !balanceLow && (
            <Card className="p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <StepBadge n={3} done={step >= 3} />
                <h2 className="font-semibold text-txt">Mint 12 NAND gates</h2>
              </div>

              {mintSkipped && (
                <p className="text-sm mb-3 text-verified">
                  Skipped — balance already ≥ 12 NAND gates.
                </p>
              )}

              {mintSimMsg && (
                <p className={`text-xs font-mono mb-3 ${mintSimMsg.startsWith('✓') ? 'text-verified' : 'text-rejected'}`}>
                  {mintSimMsg}
                </p>
              )}

              {mintHash && (
                <div className="mb-2 text-sm flex items-center gap-2">
                  <span className="text-muted">Tx:</span>
                  <TxLink hash={mintHash} />
                </div>
              )}

              {nandBalAfterMint !== null && (
                <p className="text-sm mb-3">
                  <span className="text-muted">Balance after mint: </span>
                  <span className={`font-semibold font-mono ${nandBalAfterMint >= 12n ? 'text-verified' : 'text-rejected'}`}>
                    {nandBalAfterMint.toString()} gates
                    {nandBalAfterMint >= 12n ? ' ✓' : ' ✗ (< 12 — do not proceed)'}
                  </span>
                </p>
              )}

              {step === 2 && (
                <div className="space-y-3">
                  <p className="text-xs text-muted">
                    Simulates then calls <code className="text-txt-soft">transistors.mint(0, 12)</code> with value{' '}
                    <code className="text-txt-soft">
                      {mintCost !== null ? `${formatEther(mintCost)} OKB` : '…'}
                    </code>
                    {nandBal !== null && nandBal >= 12n && ' — balance ≥ 12, will be skipped.'}
                  </p>
                  <Button variant="primary" size="md" onClick={mintNand} disabled={loading}>
                    {loading
                      ? <><Loader2 size={14} className="animate-spin" />Working…</>
                      : (nandBal !== null && nandBal >= 12n) ? 'Skip (balance ≥ 12)' : 'Mint 12 NAND gates'}
                  </Button>
                </div>
              )}
            </Card>
          )}

          {/* ── Step 4: tape out ───────────────────────────────────────── */}
          {step >= 3 && (
            <Card className="p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <StepBadge n={4} done={step >= 4} />
                <h2 className="font-semibold text-txt">Tape out 7-input AND circuit</h2>
              </div>

              {approvalHash && (
                <div className="mb-2 text-sm flex items-center gap-2">
                  <span className="text-muted">Approval tx:</span>
                  <TxLink hash={approvalHash} />
                  {approvalDone && <span className="text-verified text-xs">✓ approved</span>}
                </div>
              )}

              {simMsg && (
                <p className={`text-xs font-mono mb-3 ${
                  simMsg.startsWith('✓') ? 'text-verified' :
                  simMsg.startsWith('⚠') ? 'text-pending' :
                  'text-rejected'
                }`}>
                  {simMsg}
                </p>
              )}
              {tapeoutHash && (
                <div className="mb-3 text-sm flex items-center gap-2">
                  <span className="text-muted">Tx:</span>
                  <TxLink hash={tapeoutHash} />
                </div>
              )}
              {circuitId !== null && (
                <div className="mb-3 space-y-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted">Circuit ID</span>
                    <code className="font-mono font-bold text-txt">{circuitId.toString()}</code>
                  </div>
                  {nlVerified !== null && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted">netlist(id) matches</span>
                      <span className={nlVerified ? 'text-verified' : 'text-rejected text-xs'}>
                        {nlVerified ? '✓ correct' : '✗ MISMATCH — wrong circuit ID'}
                      </span>
                    </div>
                  )}
                  {ownerOk !== null && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted">ownerOf(id) == me</span>
                      <span className={ownerOk ? 'text-verified' : 'text-rejected'}>
                        {ownerOk ? '✓ yes' : '✗ no'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {step === 3 && (
                <div>
                  <p className="text-xs text-muted mb-3">
                    Runs <code className="text-txt-soft">eth_call</code> simulation first. If the
                    simulation throws <code className="text-txt-soft">ERC1155MissingApprovalForAll</code>,
                    automatically sends <code className="text-txt-soft">setApprovalForAll(circuits, true)</code>{' '}
                    and re-simulates. Then sends{' '}
                    <code className="text-txt-soft">circuits.tapeout(netlist, 7, 1)</code>{' '}
                    with value <code className="text-txt-soft">
                      {tapeoutFee !== null ? `${formatEther(tapeoutFee)} OKB` : '…'}
                    </code>.
                  </p>
                  <Button variant="primary" size="md" onClick={tapeOut} disabled={loading}>
                    {loading ? <><Loader2 size={14} className="animate-spin" />Working…</> : 'Simulate + tape out'}
                  </Button>
                </div>
              )}
            </Card>
          )}

          {/* ── Step 5: eval check ─────────────────────────────────────── */}
          {step >= 4 && (
            <Card className="p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <StepBadge n={5} done={step >= 5} />
                <h2 className="font-semibold text-txt">Verify circuit evaluation</h2>
              </div>

              {step >= 5 && (
                <div className="mb-4 font-mono text-xs space-y-2">
                  {ev7f && (
                    <div className={`flex items-start gap-2 ${ev7f.pass ? 'text-verified' : 'text-rejected'}`}>
                      <span className="shrink-0">{ev7f.pass ? '✓' : '✗'}</span>
                      <span>
                        eval({circuitId?.toString()}, 0x7f) → 0x{ev7f.out.toString(16).padStart(2, '0')}
                        <span className="text-muted ml-2">all 7 inputs true → AND=1 expected 0x01</span>
                      </span>
                    </div>
                  )}
                  {ev7b && (
                    <div className={`flex items-start gap-2 ${ev7b.pass ? 'text-verified' : 'text-rejected'}`}>
                      <span className="shrink-0">{ev7b.pass ? '✓' : '✗'}</span>
                      <span>
                        eval({circuitId?.toString()}, 0x7b) → 0x{ev7b.out.toString(16).padStart(2, '0')}
                        <span className="text-muted ml-2">amount_ok=0 (bit 2 clear) → AND=0 expected 0x00</span>
                      </span>
                    </div>
                  )}
                  {!evalAllPass && ev7f && ev7b && (
                    <p className="text-rejected font-sans text-xs mt-1">
                      Eval mismatch — circuit may have wrong ID or wrong netlist. Check the tx receipt and re-run.
                    </p>
                  )}
                </div>
              )}

              {step === 4 && (
                <Button variant="primary" size="md" onClick={runEval} disabled={loading}>
                  {loading ? <><Loader2 size={14} className="animate-spin" />Evaluating…</> : 'Run eval checks'}
                </Button>
              )}
            </Card>
          )}

          {/* ── Step 6: env output ─────────────────────────────────────── */}
          {step >= 5 && circuitId !== null && (
            <Card className="p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <StepBadge n={6} done={evalAllPass} error={!evalAllPass} />
                <h2 className="font-semibold text-txt">
                  {evalAllPass ? 'Copy env variables' : 'Eval failed — do not use these values'}
                </h2>
              </div>

              {evalAllPass ? (
                <>
                  <p className="text-sm text-muted mb-3">
                    Add to Vercel environment variables and your local <code className="text-txt-soft">.env</code>:
                  </p>
                  <CopyableCode text={envText} />
                  <p className="text-xs text-muted mt-3">
                    Circuit #{circuitId.toString()} — 7-input AND, 12 NAND gates, nIn=7, nOut=1.
                    Eval passed for 0x7f (→ 0x01) and 0x7b (→ 0x00).
                  </p>
                </>
              ) : (
                <p className="text-sm text-rejected">
                  One or more eval checks failed. Do not set these env vars — the circuit may be incorrect.
                  Check the OKLink tx and retry.
                </p>
              )}
            </Card>
          )}

        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-muted mt-10">
          Processor: <code className="font-mono">{PROCESSOR}</code> · chain 196
        </p>
      </main>
    </div>
  )
}
