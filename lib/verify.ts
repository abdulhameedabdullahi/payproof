import { keccak256, toHex, hexToBytes } from 'viem'
import type { Prisma } from '@prisma/client'
import { prisma } from './prisma'
import { makePublicClient } from './chain'
import { packBits, mirrorEval, evalCircuit, type Checks } from './circuit'

const TRANSFER_TOPIC = keccak256(toHex('Transfer(address,address,uint256)'))
const MIN_CONFS = BigInt(process.env.MIN_CONFIRMATIONS ?? '3')

function padAddress(addr: string): string {
  return ('0x' + addr.replace('0x', '').padStart(64, '0')).toLowerCase()
}

export interface VerifyResult {
  id: string
  status: 'VERIFIED' | 'PENDING' | 'REJECTED' | 'ERROR'
  inputsByte: number
  outputByte: number | null
  checks: Checks
  reasons: string[]
  blockNumber: string | null
  receivedBaseUnits: string | null
  processor: string
  circuitId: string
  evalBlock: string | null
  error: string | null
  txHash: string
  requestId: string
  createdAt: Date
}

export async function verifyPayment(ref: string, rawTxHash: string): Promise<VerifyResult> {
  const txHash = rawTxHash.toLowerCase() as `0x${string}`

  const request = await prisma.paymentRequest.findUnique({
    where: { ref },
    include: { merchant: true },
  })
  if (!request) throw new Error('Payment request not found')

  // Return existing non-pending result for the same (request, txHash)
  const existing = await prisma.verification.findFirst({
    where: { requestId: request.id, txHash },
    orderBy: { createdAt: 'desc' },
  })
  if (existing && existing.status !== 'PENDING') {
    return existing as unknown as VerifyResult
  }

  const processor = process.env.TAPEOUT_PROCESSOR_ADDRESS ?? 'mock'
  const circuitId = process.env.PAYPROOF_CIRCUIT_ID ?? '0'
  const merchantAddr = request.merchant.address.toLowerCase()
  const usdt0Addr = process.env.USDT0_ADDRESS?.toLowerCase()

  // E: txHash not already VERIFIED for a *different* request
  const reuseCheck = await prisma.verification.findFirst({
    where: { txHash, status: 'VERIFIED', requestId: { not: request.id } },
  })
  const E = !reuseCheck

  const client = makePublicClient()

  let receipt: Awaited<ReturnType<typeof client.getTransactionReceipt>> | null = null
  try {
    receipt = await client.getTransactionReceipt({ hash: txHash })
  } catch {
    receipt = null
  }

  if (!receipt) {
    const checks: Checks = { A: false, B: false, C: false, D: false, E, F: false, G: false }
    const inputsByte = packBits(checks)
    const reasons = [
      'Transaction not found yet — waiting for confirmation',
      ...(!E ? ['This transaction was already used for another payment'] : []),
    ]
    const record = await upsertVerification(existing?.id, {
      requestId: request.id,
      txHash,
      status: 'PENDING',
      inputsByte,
      outputByte: null,
      checks: checks as unknown as Prisma.InputJsonValue,
      reasons,
      blockNumber: null,
      receivedBaseUnits: null,
      processor,
      circuitId,
      evalBlock: null,
      error: null,
    })
    return record as unknown as VerifyResult
  }

  const [tx, block, latestBlock] = await Promise.all([
    client.getTransaction({ hash: txHash }),
    client.getBlock({ blockNumber: receipt.blockNumber }),
    client.getBlockNumber(),
  ])

  const A = receipt.status === 'success'

  let receivedBaseUnits = 0n
  let B = false
  let C = false
  let D = false

  if (request.asset === 'OKB') {
    if (tx.to?.toLowerCase() === merchantAddr) {
      receivedBaseUnits = tx.value
    }
    B = receivedBaseUnits > 0n
    C = receivedBaseUnits >= BigInt(request.amountBaseUnits)
    D = tx.to?.toLowerCase() === merchantAddr && tx.value > 0n
  } else if (request.asset === 'USDT0' && usdt0Addr) {
    const merchantPadded = padAddress(merchantAddr)
    for (const log of receipt.logs) {
      if (
        log.address.toLowerCase() === usdt0Addr &&
        log.topics[0] === TRANSFER_TOPIC &&
        log.topics[2]?.toLowerCase() === merchantPadded
      ) {
        const val = hexToBytes(log.data).reduce((acc, b) => (acc << 8n) | BigInt(b), 0n)
        receivedBaseUnits += val
        D = true
      }
    }
    B = receivedBaseUnits > 0n
    C = receivedBaseUnits >= BigInt(request.amountBaseUnits)
  }

  const F = latestBlock - receipt.blockNumber >= MIN_CONFS
  const requestCreatedTs = BigInt(Math.floor(request.createdAt.getTime() / 1000)) - 60n
  const G = block.timestamp >= requestCreatedTs

  const checks: Checks = { A, B, C, D, E, F, G }
  const inputsByte = packBits(checks)
  const mirror = mirrorEval(inputsByte)

  const reasonMap: [keyof Checks, string][] = [
    ['A', 'Transaction failed on-chain'],
    ['B', 'Payment went to a different address'],
    ['C', 'Amount is less than requested'],
    ['D', 'Wrong token or asset'],
    ['E', 'This transaction was already used for another payment'],
    ['F', 'Waiting for confirmations'],
    ['G', 'Transaction was made before this payment request existed'],
  ]
  const reasons = reasonMap.filter(([k]) => !checks[k]).map(([, msg]) => msg)

  let status: VerifyResult['status']
  let outputByte: number | null = null
  let evalBlock: string | null = null
  let error: string | null = null

  try {
    const result = await evalCircuit(inputsByte)
    outputByte = result.outputByte
    evalBlock = result.evalBlock

    const circuitSaysValid = (outputByte & 1) === 1

    if (circuitSaysValid !== mirror) {
      status = 'ERROR'
      error = 'Circuit output and mirror disagree'
    } else if (circuitSaysValid) {
      status = 'VERIFIED'
    } else if (!F && checks.A && checks.B && checks.C && checks.D && checks.E && checks.G) {
      status = 'PENDING'
    } else {
      status = 'REJECTED'
    }
  } catch (err) {
    status = 'ERROR'
    error = String(err)
  }

  const record = await upsertVerification(existing?.id, {
    requestId: request.id,
    txHash,
    status,
    inputsByte,
    outputByte,
    checks: checks as unknown as Prisma.InputJsonValue,
    reasons,
    blockNumber: receipt.blockNumber.toString(),
    receivedBaseUnits: receivedBaseUnits.toString(),
    processor,
    circuitId,
    evalBlock,
    error,
  })

  if (status === 'VERIFIED') {
    await prisma.paymentRequest.update({ where: { id: request.id }, data: { status: 'PAID' } })
  }

  return record as unknown as VerifyResult
}

async function upsertVerification(existingId: string | undefined, data: {
  requestId: string
  txHash: string
  status: string
  inputsByte: number
  outputByte: number | null
  checks: Prisma.InputJsonValue
  reasons: Prisma.InputJsonValue
  blockNumber: string | null
  receivedBaseUnits: string | null
  processor: string
  circuitId: string
  evalBlock: string | null
  error: string | null
}) {
  if (existingId) {
    return prisma.verification.update({ where: { id: existingId }, data })
  }
  return prisma.verification.create({ data })
}
