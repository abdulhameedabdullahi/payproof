/**
 * Run: npx tsx scripts/check-nand.ts <your-wallet-address>
 * Checks NAND balance, supply cap situation, and whether you can still tapeout.
 */
import { createPublicClient, http, defineChain, type Hex, keccak256, toBytes, hexToBytes } from 'viem'

const TRANSISTORS = '0x84b5a5c6fE305319458113b87c09a2A241427D2D' as const
const PROCESSOR   = '0xB04EB79D1A5EECaabAAfF7B77d7c27578EE693FF' as const

const xLayer = defineChain({
  id: 196, name: 'X Layer',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.xlayer.tech'] } },
})
const client = createPublicClient({ chain: xLayer, transport: http() })

function sel(sig: string) { return keccak256(toBytes(sig)).slice(0, 10) as Hex }

async function tryRead(label: string, addr: Hex, abi: object[], fn: string, args: unknown[] = []) {
  try {
    const v = await client.readContract({ address: addr, abi: abi as never, functionName: fn, args: args as never })
    console.log(`  ${label}: ${v}`)
    return v
  } catch (e) {
    console.log(`  ${label}: ERROR — ${e instanceof Error ? e.message.slice(0, 100) : e}`)
    return null
  }
}

;(async () => {
  const addr = process.argv[2] as Hex | undefined
  if (!addr) { console.error('Usage: npx tsx scripts/check-nand.ts <wallet-address>'); process.exit(1) }

  console.log(`\nWallet: ${addr}\n`)

  console.log('── Transistors contract ───────────────────────────────────────────')
  const balAbi    = [{ name: 'balanceOf',    type: 'function', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'uint256' }] }]
  const supplyAbi = [{ name: 'totalSupply',  type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'uint256' }] }]
  const capAbi    = [{ name: 'cap',          type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'uint256' }] }]
  const maxSAbi   = [{ name: 'maxSupply',    type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'uint256' }] }]
  const maxSAbi0  = [{ name: 'maxSupply',    type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }]
  const capAbi0   = [{ name: 'supplyCap',    type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'uint256' }] }]
  const mintedAbi = [{ name: 'minted',       type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'uint256' }] }]
  const mpAbi     = [{ name: 'mintPrice',    type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }]
  const pfAbi     = [{ name: 'protocolFee',  type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }]

  const nandBal = await tryRead('Your NAND balance (token 0)', TRANSISTORS, balAbi, 'balanceOf', [addr, 0n])
  await tryRead('totalSupply(0)',  TRANSISTORS, supplyAbi, 'totalSupply', [0n])
  await tryRead('cap(0)',          TRANSISTORS, capAbi,    'cap',         [0n])
  await tryRead('maxSupply(0)',    TRANSISTORS, maxSAbi,   'maxSupply',   [0n])
  await tryRead('maxSupply()',     TRANSISTORS, maxSAbi0,  'maxSupply',   [])
  await tryRead('supplyCap(0)',    TRANSISTORS, capAbi0,   'supplyCap',   [0n])
  await tryRead('minted(0)',       TRANSISTORS, mintedAbi, 'minted',      [0n])
  await tryRead('mintPrice()',     TRANSISTORS, mpAbi,     'mintPrice',   [])
  await tryRead('protocolFee()',   TRANSISTORS, pfAbi,     'protocolFee', [])

  // Try minting just 1 gate with eth_call to see if the error is total-cap or per-tx
  console.log('\n── Simulate mint(0, 1) via eth_call ───────────────────────────────')
  const mintPrice = await client.readContract({ address: TRANSISTORS, abi: mpAbi as never, functionName: 'mintPrice' }).catch(() => 0n) as bigint
  const protFee   = await client.readContract({ address: TRANSISTORS, abi: pfAbi as never, functionName: 'protocolFee' }).catch(() => 0n) as bigint
  try {
    await client.simulateContract({
      account: addr, address: TRANSISTORS,
      abi: [{ name: 'mint', type: 'function', stateMutability: 'payable', inputs: [{ type: 'uint256' }, { type: 'uint256' }], outputs: [] }],
      functionName: 'mint', args: [0n, 1n], value: mintPrice + protFee,
    })
    console.log('  Simulating mint(0,1): ✓ PASSES — supply not fully exhausted')
  } catch (e) {
    console.log(`  Simulating mint(0,1): ✗ REVERTS — ${e instanceof Error ? e.message.slice(0, 120) : e}`)
  }

  // Check if there are other gate types (token IDs 1, 2, 3)
  console.log('\n── Other gate type balances (token IDs 1–3) ───────────────────────')
  for (const id of [1n, 2n, 3n]) {
    await tryRead(`Your balance of token ${id}`, TRANSISTORS, balAbi, 'balanceOf', [addr, id])
  }

  console.log('\n── Circuits contract ──────────────────────────────────────────────')
  const nextIdAbi = [{ name: 'nextId', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }]
  const feeAbi    = [{ name: 'TAPEOUT_FEE', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }]
  await tryRead('nextId()', PROCESSOR, nextIdAbi, 'nextId')
  await tryRead('TAPEOUT_FEE()', PROCESSOR, feeAbi, 'TAPEOUT_FEE')

  if (nandBal !== null && (nandBal as bigint) >= 12n) {
    console.log(`\n✓ You already have ${nandBal} NAND gates — SKIP minting, go straight to tapeout!`)
  } else {
    console.log(`\n✗ Not enough NAND gates (have ${nandBal ?? 'unknown'}, need 12). Supply cap is hit.`)
    console.log('  Options:')
    console.log('  1. Wait and retry (if cap resets per epoch/day)')
    console.log('  2. Contact Cerebr team to increase supply or get gates directly')
    console.log('  3. Check if you can get NAND from another address you control')
  }

  console.log('')
})()
