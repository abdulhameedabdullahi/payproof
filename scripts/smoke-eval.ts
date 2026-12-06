/**
 * Smoke-test the viem eval() call against Cerebr's known AND circuit (#1).
 * Run: npm run smoke
 * Expected:
 *   eval(1, 0x03) → 0x01  (both bits set → AND = 1)
 *   eval(1, 0x01) → 0x00  (only one bit  → AND = 0)
 */
import { createPublicClient, http, defineChain, toHex, hexToBytes } from 'viem'

const CEREBR_PROCESSOR = '0xB04EB79D1A5EECaabAAfF7B77d7c27578EE693FF' as const
const CEREBR_AND_CIRCUIT = 1n

const xLayer = defineChain({
  id: 196,
  name: 'X Layer',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.xlayer.tech'] } },
  blockExplorers: { default: { name: 'OKLink', url: 'https://www.oklink.com/xlayer' } },
})

const evalAbi = [
  {
    name: 'eval',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }, { name: 'inputs', type: 'bytes' }],
    outputs: [{ type: 'bytes' }],
  },
] as const

const client = createPublicClient({ chain: xLayer, transport: http() })

async function call(inputs: number): Promise<number> {
  const result = await client.readContract({
    address: CEREBR_PROCESSOR,
    abi: evalAbi,
    functionName: 'eval',
    args: [CEREBR_AND_CIRCUIT, toHex(inputs, { size: 1 })],
  })
  const bytes = hexToBytes(result as `0x${string}`)
  return bytes[0] ?? 0
}

;(async () => {
  console.log('Smoke-testing Cerebr AND circuit on X Layer...')

  const r1 = await call(0x03)
  console.log(`eval(1, 0x03) → 0x${r1.toString(16).padStart(2, '0')}  (expected 0x01) ${r1 === 0x01 ? '✓' : '✗ FAIL'}`)

  const r2 = await call(0x01)
  console.log(`eval(1, 0x01) → 0x${r2.toString(16).padStart(2, '0')}  (expected 0x00) ${r2 === 0x00 ? '✓' : '✗ FAIL'}`)

  if (r1 === 0x01 && r2 === 0x00) {
    console.log('\nAll checks passed — viem eval() call works correctly.')
  } else {
    console.error('\nOne or more checks failed.')
    process.exit(1)
  }
})()
