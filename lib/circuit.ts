import { toHex, hexToBytes } from 'viem'
import { makePublicClient } from './chain'

export const evalAbi = [
  {
    name: 'eval',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'id', type: 'uint256' },
      { name: 'inputs', type: 'bytes' },
    ],
    outputs: [{ type: 'bytes' }],
  },
] as const

export interface Checks {
  A: boolean // tx_success
  B: boolean // recipient_ok
  C: boolean // amount_ok
  D: boolean // token_ok
  E: boolean // not_reused
  F: boolean // confirmed
  G: boolean // fresh
}

export function packBits(checks: Checks): number {
  const bits: (keyof Checks)[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  return bits.reduce((acc, key, i) => acc | (checks[key] ? 1 << i : 0), 0)
}

export function mirrorEval(inputsByte: number): boolean {
  return inputsByte === 0x7f
}

export async function evalCircuit(inputsByte: number): Promise<{ outputByte: number; evalBlock: string }> {
  if (process.env.CIRCUIT_MODE === 'mock') {
    return { outputByte: mirrorEval(inputsByte) ? 1 : 0, evalBlock: 'mock' }
  }

  const processor = process.env.TAPEOUT_PROCESSOR_ADDRESS as `0x${string}`
  if (!processor) throw new Error('TAPEOUT_PROCESSOR_ADDRESS not set')

  const circuitId = BigInt(process.env.PAYPROOF_CIRCUIT_ID ?? '0')
  const client = makePublicClient()

  const [result, blockNumber] = await Promise.all([
    client.readContract({
      address: processor,
      abi: evalAbi,
      functionName: 'eval',
      args: [circuitId, toHex(inputsByte, { size: 1 })],
    }),
    client.getBlockNumber(),
  ])

  const bytes = hexToBytes(result as `0x${string}`)
  const outputByte = (bytes[0] ?? 0) & 0xff
  return { outputByte, evalBlock: blockNumber.toString() }
}
