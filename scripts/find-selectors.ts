/**
 * Probe the Cerebr processor and transistors contracts.
 * - Follows beacon proxies (EIP-1967 beacon slot) to find the logic bytecode.
 * - Scans bytecode for PUSH4 (0x63) prefixes to confirm which function
 *   signatures are actually present.
 * - Also verifies eval() on circuit 1 still works.
 *
 * Run: npx tsx scripts/find-selectors.ts
 */
import { createPublicClient, http, defineChain, keccak256, toBytes, hexToBytes, type Hex } from 'viem'

const PROCESSOR = '0xB04EB79D1A5EECaabAAfF7B77d7c27578EE693FF' as const

const xLayer = defineChain({
  id: 196,
  name: 'X Layer',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.xlayer.tech'] } },
  blockExplorers: { default: { name: 'OKLink', url: 'https://www.oklink.com/xlayer' } },
})

const client = createPublicClient({ chain: xLayer, transport: http() })

// EIP-1967 storage slots
const BEACON_SLOT = '0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50' as Hex
const IMPL_SLOT   = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc' as Hex

// First 4 bytes of keccak256(sig)
function sel(sig: string): Hex {
  return keccak256(toBytes(sig)).slice(0, 10) as Hex
}

// Follow proxies to reach the logic contract that holds bytecode
async function getLogicAddress(addr: Hex): Promise<Hex> {
  // Beacon proxy check (EIP-1967 beacon slot)
  const beaconSlot = await client.getStorageAt({ address: addr, slot: BEACON_SLOT })
  if (beaconSlot && BigInt(beaconSlot) !== 0n) {
    const beaconAddr = ('0x' + beaconSlot.slice(-40)) as Hex
    console.log(`    beacon proxy → beacon at ${beaconAddr}`)
    try {
      const impl = await client.readContract({
        address: beaconAddr,
        abi: [{ name: 'implementation', type: 'function', stateMutability: 'view',
                inputs: [], outputs: [{ type: 'address' }] }],
        functionName: 'implementation',
      })
      const implAddr = impl as Hex
      console.log(`    beacon.implementation() → ${implAddr}`)
      return implAddr
    } catch (e) {
      console.log(`    beacon.implementation() reverted: ${e instanceof Error ? e.message : e}`)
    }
  }

  // EIP-1967 direct proxy check
  const implSlot = await client.getStorageAt({ address: addr, slot: IMPL_SLOT })
  if (implSlot && BigInt(implSlot) !== 0n) {
    const impl = ('0x' + implSlot.slice(-40)) as Hex
    console.log(`    EIP-1967 proxy → implementation at ${impl}`)
    return impl
  }

  console.log(`    not a recognised proxy — bytecode is at this address`)
  return addr
}

// Scan for PUSH4 (0x63) followed by exactly these 4 bytes
function findInBytecode(bytecode: Hex, candidates: Record<string, Hex>): Record<string, boolean> {
  const bytes = hexToBytes(bytecode)
  const result: Record<string, boolean> = {}

  for (const [sig, selector] of Object.entries(candidates)) {
    const s = hexToBytes(selector as Hex)
    let found = false
    for (let i = 0; i + 4 < bytes.length; i++) {
      if (bytes[i] === 0x63 &&
          bytes[i + 1] === s[0] && bytes[i + 2] === s[1] &&
          bytes[i + 3] === s[2] && bytes[i + 4] === s[3]) {
        found = true
        break
      }
    }
    result[sig] = found
  }
  return result
}

const evalAbi = [
  { name: 'eval', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }, { name: 'inputs', type: 'bytes' }],
    outputs: [{ type: 'bytes' }] },
] as const

;(async () => {
  // ── Circuits contract ────────────────────────────────────────────────────────
  const circuitsCandidates: Record<string, Hex> = {
    'eval(uint256,bytes)':           sel('eval(uint256,bytes)'),
    'transistors()':                 sel('transistors()'),
    'tapeout(bytes,uint8,uint8)':    sel('tapeout(bytes,uint8,uint8)'),
    'tapeout(bytes,uint16,uint16)':  sel('tapeout(bytes,uint16,uint16)'),
    'tapeout(bytes,uint32,uint32)':  sel('tapeout(bytes,uint32,uint32)'),
    'tapeout(bytes,uint256,uint256)':sel('tapeout(bytes,uint256,uint256)'),
    'TAPEOUT_FEE()':                 sel('TAPEOUT_FEE()'),
    'tapeoutFee()':                  sel('tapeoutFee()'),
    'nextId()':                      sel('nextId()'),
    'netlist(uint256)':              sel('netlist(uint256)'),
    'ownerOf(uint256)':              sel('ownerOf(uint256)'),
    'name()':                        sel('name()'),
    'symbol()':                      sel('symbol()'),
  }

  console.log('\n══ Circuits contract ══════════════════════════════════════════════')
  console.log(`Address : ${PROCESSOR}`)
  const circuitsLogic = await getLogicAddress(PROCESSOR as Hex)

  const circuitsBytecode = await client.getBytecode({ address: circuitsLogic })
  if (!circuitsBytecode || circuitsBytecode === '0x') {
    console.log('No bytecode found — wrong address or undeployed.')
  } else {
    console.log(`Bytecode: ${(circuitsBytecode.length - 2) / 2} bytes`)
    const circuitsFound = findInBytecode(circuitsBytecode, circuitsCandidates)
    for (const [sig, found] of Object.entries(circuitsFound)) {
      const mark = found ? '✓' : '✗'
      console.log(`  ${mark}  ${sig.padEnd(32)} ${circuitsCandidates[sig]}`)
    }
  }

  // ── Read transistors address ─────────────────────────────────────────────────
  console.log('\n══ transistors() ══════════════════════════════════════════════════')
  let transistorsAddr: Hex | null = null
  try {
    const t = await client.readContract({
      address: PROCESSOR as Hex,
      abi: [{ name: 'transistors', type: 'function', stateMutability: 'view',
              inputs: [], outputs: [{ type: 'address' }] }],
      functionName: 'transistors',
    })
    transistorsAddr = t as Hex
    console.log(`transistors() = ${transistorsAddr}`)
  } catch (e) {
    console.log(`transistors() failed: ${e instanceof Error ? e.message : e}`)
  }

  // ── Transistors contract ─────────────────────────────────────────────────────
  if (transistorsAddr) {
    const transistorsCandidates: Record<string, Hex> = {
      'mint(uint256,uint256)':       sel('mint(uint256,uint256)'),
      'mint(uint8,uint256)':         sel('mint(uint8,uint256)'),
      'mintPrice()':                 sel('mintPrice()'),
      'mintPrice(uint256)':          sel('mintPrice(uint256)'),
      'protocolFee()':               sel('protocolFee()'),
      'balanceOf(address,uint256)':  sel('balanceOf(address,uint256)'),
      'uri(uint256)':                sel('uri(uint256)'),
    }

    console.log('\n══ Transistors contract ════════════════════════════════════════════')
    console.log(`Address : ${transistorsAddr}`)
    const transistorsLogic = await getLogicAddress(transistorsAddr)

    const transistorsBytecode = await client.getBytecode({ address: transistorsLogic })
    if (!transistorsBytecode || transistorsBytecode === '0x') {
      console.log('No bytecode found.')
    } else {
      console.log(`Bytecode: ${(transistorsBytecode.length - 2) / 2} bytes`)
      const transistorsFound = findInBytecode(transistorsBytecode, transistorsCandidates)
      for (const [sig, found] of Object.entries(transistorsFound)) {
        const mark = found ? '✓' : '✗'
        console.log(`  ${mark}  ${sig.padEnd(32)} ${transistorsCandidates[sig]}`)
      }
    }

    // Try to read mintPrice and protocolFee
    console.log('\n── Live reads from transistors ────────────────────────────────────')
    for (const { fn, abi } of [
      { fn: 'mintPrice', abi: [{ name: 'mintPrice', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }] },
      { fn: 'protocolFee', abi: [{ name: 'protocolFee', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }] },
    ]) {
      try {
        const v = await client.readContract({ address: transistorsAddr, abi: abi as never, functionName: fn })
        const wei = v as bigint
        console.log(`${fn}() = ${wei} wei = ${Number(wei) / 1e18} OKB`)
      } catch (e) {
        console.log(`${fn}() failed: ${e instanceof Error ? e.message.slice(0, 80) : e}`)
      }
    }
  }

  // ── Live reads from circuits ─────────────────────────────────────────────────
  console.log('\n── Live reads from circuits ───────────────────────────────────────')
  for (const { fn, abi } of [
    { fn: 'TAPEOUT_FEE', abi: [{ name: 'TAPEOUT_FEE', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }] },
    { fn: 'tapeoutFee',  abi: [{ name: 'tapeoutFee',  type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }] },
    { fn: 'nextId',      abi: [{ name: 'nextId',       type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }] },
  ]) {
    try {
      const v = await client.readContract({ address: PROCESSOR as Hex, abi: abi as never, functionName: fn })
      const val = v as bigint
      if (fn.includes('FEE') || fn.includes('Fee')) {
        console.log(`${fn}() = ${val} wei = ${Number(val) / 1e18} OKB`)
      } else {
        console.log(`${fn}() = ${val}`)
      }
    } catch (e) {
      console.log(`${fn}() failed: ${e instanceof Error ? e.message.slice(0, 80) : e}`)
    }
  }

  // ── Eval check ───────────────────────────────────────────────────────────────
  console.log('\n══ eval() check on circuit 1 ══════════════════════════════════════')
  for (const [input, expected] of [['0x03', 0x01], ['0x7f', 0x01], ['0x7b', 0x00]] as const) {
    try {
      const r = await client.readContract({
        address: PROCESSOR as Hex, abi: evalAbi, functionName: 'eval',
        args: [1n, input],
      })
      const b = hexToBytes(r as Hex)
      const ok = b[0] === expected
      console.log(`  eval(1, ${input}) → 0x${b[0]?.toString(16).padStart(2, '0')}  expected 0x${expected.toString(16)}  ${ok ? '✓' : '✗ MISMATCH'}`)
    } catch (e) {
      console.log(`  eval(1, ${input}) threw: ${e instanceof Error ? e.message.slice(0, 80) : e}`)
    }
  }

  console.log('\nDone.')
})()
