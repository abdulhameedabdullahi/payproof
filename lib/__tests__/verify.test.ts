import { describe, it, expect } from 'vitest'
import { packBits, mirrorEval, type Checks } from '../circuit'
import { padAddress, parseErc20Transfers, mapStatus, TRANSFER_TOPIC, type TransferLog } from '../verify'

// ── Helpers ───────────────────────────────────────────────────────────────────

const ALL_TRUE: Checks = { A: true, B: true, C: true, D: true, E: true, F: true, G: true }
const ALL_FALSE: Checks = { A: false, B: false, C: false, D: false, E: false, F: false, G: false }

function only(key: keyof Checks): Checks {
  return { ...ALL_FALSE, [key]: true }
}

function allExcept(key: keyof Checks): Checks {
  return { ...ALL_TRUE, [key]: false }
}

function makeTransferLog(
  tokenAddr: string,
  to: string,
  amount: bigint,
): TransferLog {
  return {
    address: tokenAddr,
    topics: [
      TRANSFER_TOPIC,
      padAddress('0x1111111111111111111111111111111111111111'),
      padAddress(to),
    ],
    data: `0x${amount.toString(16).padStart(64, '0')}` as `0x${string}`,
  }
}

const TOKEN = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const MERCHANT = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'

// ── packBits ──────────────────────────────────────────────────────────────────

describe('packBits', () => {
  it('all false → 0x00', () => {
    expect(packBits(ALL_FALSE)).toBe(0x00)
  })

  it('all true → 0x7f', () => {
    expect(packBits(ALL_TRUE)).toBe(0x7f)
  })

  it('only A (bit 0) → 0x01', () => {
    expect(packBits(only('A'))).toBe(0x01)
  })

  it('only B (bit 1) → 0x02', () => {
    expect(packBits(only('B'))).toBe(0x02)
  })

  it('only C (bit 2) → 0x04', () => {
    expect(packBits(only('C'))).toBe(0x04)
  })

  it('only D (bit 3) → 0x08', () => {
    expect(packBits(only('D'))).toBe(0x08)
  })

  it('only E (bit 4) → 0x10', () => {
    expect(packBits(only('E'))).toBe(0x10)
  })

  it('only F (bit 5) → 0x20', () => {
    expect(packBits(only('F'))).toBe(0x20)
  })

  it('only G (bit 6) → 0x40', () => {
    expect(packBits(only('G'))).toBe(0x40)
  })

  it('A+F → 0x21', () => {
    expect(packBits({ ...ALL_FALSE, A: true, F: true })).toBe(0x21)
  })

  it('all-except-F → 0x5f', () => {
    expect(packBits(allExcept('F'))).toBe(0x5f)
  })
})

describe('mirrorEval', () => {
  it('0x7f → true', () => {
    expect(mirrorEval(0x7f)).toBe(true)
  })

  it('0x7e → false', () => {
    expect(mirrorEval(0x7e)).toBe(false)
  })

  it('0x00 → false', () => {
    expect(mirrorEval(0x00)).toBe(false)
  })
})

// ── mapStatus ─────────────────────────────────────────────────────────────────

describe('mapStatus', () => {
  it('all true checks, circuit=mirror=true → VERIFIED', () => {
    expect(mapStatus(ALL_TRUE, true, true).status).toBe('VERIFIED')
  })

  it('circuit says valid but mirror says invalid → ERROR', () => {
    const r = mapStatus(ALL_TRUE, true, false)
    expect(r.status).toBe('ERROR')
    expect(r.error).toMatch(/disagree/)
  })

  it('mirror says valid but circuit says invalid → ERROR', () => {
    const r = mapStatus(ALL_TRUE, false, true)
    expect(r.status).toBe('ERROR')
    expect(r.error).toMatch(/disagree/)
  })

  it('only F false (confirmed pending), circuit=mirror=false → PENDING', () => {
    expect(mapStatus(allExcept('F'), false, false).status).toBe('PENDING')
  })

  it('A false → REJECTED', () => {
    expect(mapStatus(allExcept('A'), false, false).status).toBe('REJECTED')
  })

  it('B false → REJECTED', () => {
    expect(mapStatus(allExcept('B'), false, false).status).toBe('REJECTED')
  })

  it('G false → REJECTED (not pending)', () => {
    expect(mapStatus(allExcept('G'), false, false).status).toBe('REJECTED')
  })

  it('multiple false checks → REJECTED', () => {
    expect(mapStatus({ ...ALL_TRUE, A: false, B: false }, false, false).status).toBe('REJECTED')
  })

  it('no error on VERIFIED', () => {
    expect(mapStatus(ALL_TRUE, true, true).error).toBeNull()
  })

  it('no error on PENDING', () => {
    expect(mapStatus(allExcept('F'), false, false).error).toBeNull()
  })
})

// ── parseErc20Transfers ───────────────────────────────────────────────────────

describe('parseErc20Transfers', () => {
  it('single matching transfer → returns exact amount', () => {
    const logs = [makeTransferLog(TOKEN, MERCHANT, 1_000_000n)]
    expect(parseErc20Transfers(logs, TOKEN, MERCHANT)).toBe(1_000_000n)
  })

  it('multiple matching transfers → sums amounts', () => {
    const logs = [
      makeTransferLog(TOKEN, MERCHANT, 400_000n),
      makeTransferLog(TOKEN, MERCHANT, 600_000n),
    ]
    expect(parseErc20Transfers(logs, TOKEN, MERCHANT)).toBe(1_000_000n)
  })

  it('wrong token address → 0', () => {
    const logs = [makeTransferLog('0xcccccccccccccccccccccccccccccccccccccccc', MERCHANT, 1_000_000n)]
    expect(parseErc20Transfers(logs, TOKEN, MERCHANT)).toBe(0n)
  })

  it('wrong recipient → 0', () => {
    const logs = [makeTransferLog(TOKEN, '0xdddddddddddddddddddddddddddddddddddddddd', 1_000_000n)]
    expect(parseErc20Transfers(logs, TOKEN, MERCHANT)).toBe(0n)
  })

  it('empty logs → 0', () => {
    expect(parseErc20Transfers([], TOKEN, MERCHANT)).toBe(0n)
  })

  it('token address comparison is case-insensitive', () => {
    const logs = [makeTransferLog(TOKEN.toUpperCase(), MERCHANT, 500n)]
    expect(parseErc20Transfers(logs, TOKEN, MERCHANT)).toBe(500n)
  })

  it('merchant address comparison is case-insensitive (uppercase hex digits in topic)', () => {
    // Simulate a topic where the padded merchant address has uppercase hex digits
    const merchantPaddedUpper = padAddress(MERCHANT).toUpperCase().replace(/^0X/, '0x')
    const log: TransferLog = {
      address: TOKEN,
      topics: [
        TRANSFER_TOPIC,
        padAddress('0x1111111111111111111111111111111111111111'),
        merchantPaddedUpper,
      ],
      data: `0x${'0'.repeat(62)}1f4` as `0x${string}`, // 500 = 0x1f4
    }
    expect(parseErc20Transfers([log], TOKEN, MERCHANT)).toBe(500n)
  })

  it('log with wrong event topic is ignored', () => {
    const badLog: TransferLog = {
      address: TOKEN,
      topics: ['0xdeadbeef', padAddress(MERCHANT)],
      data: `0x${'0'.repeat(63)}1` as `0x${string}`,
    }
    expect(parseErc20Transfers([badLog], TOKEN, MERCHANT)).toBe(0n)
  })
})
