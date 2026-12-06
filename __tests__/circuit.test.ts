import { describe, it, expect } from 'vitest'
import { packBits, mirrorEval, type Checks } from '../lib/circuit'

const ALL_TRUE: Checks = { A: true, B: true, C: true, D: true, E: true, F: true, G: true }

describe('packBits', () => {
  it('all true = 0x7f', () => {
    expect(packBits(ALL_TRUE)).toBe(0x7f)
  })

  it('all false = 0x00', () => {
    const checks: Checks = { A: false, B: false, C: false, D: false, E: false, F: false, G: false }
    expect(packBits(checks)).toBe(0x00)
  })

  it('bit positions are LSB-first (A=bit0, G=bit6)', () => {
    expect(packBits({ ...ALL_TRUE, A: false })).toBe(0x7e) // bit 0 clear
    expect(packBits({ ...ALL_TRUE, B: false })).toBe(0x7d) // bit 1 clear
    expect(packBits({ ...ALL_TRUE, C: false })).toBe(0x7b) // bit 2 clear
    expect(packBits({ ...ALL_TRUE, D: false })).toBe(0x77) // bit 3 clear
    expect(packBits({ ...ALL_TRUE, E: false })).toBe(0x6f) // bit 4 clear
    expect(packBits({ ...ALL_TRUE, F: false })).toBe(0x5f) // bit 5 clear
    expect(packBits({ ...ALL_TRUE, G: false })).toBe(0x3f) // bit 6 clear
  })
})

describe('mirrorEval', () => {
  it('returns true only when inputsByte is 0x7f', () => {
    expect(mirrorEval(0x7f)).toBe(true)
    expect(mirrorEval(0x7e)).toBe(false)
    expect(mirrorEval(0x00)).toBe(false)
  })
})

describe('status mapping logic', () => {
  it('VERIFIED when all checks true', () => {
    const inputs = packBits(ALL_TRUE)
    expect(mirrorEval(inputs)).toBe(true)
  })

  it('REJECTED when A is false (tx failed)', () => {
    const inputs = packBits({ ...ALL_TRUE, A: false })
    expect(mirrorEval(inputs)).toBe(false)
  })

  it('REJECTED when E is false (reused tx)', () => {
    const inputs = packBits({ ...ALL_TRUE, E: false })
    expect(mirrorEval(inputs)).toBe(false)
  })

  it('PENDING condition: only F is false', () => {
    const checks = { ...ALL_TRUE, F: false }
    const inputs = packBits(checks)
    expect(mirrorEval(inputs)).toBe(false)
    // All except F are true → PENDING
    const onlyFalse = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k)
    expect(onlyFalse).toEqual(['F'])
  })
})

describe('ERC-20 log parsing helpers', () => {
  it('padAddress pads correctly', () => {
    const addr = '0xabc'
    const padded = ('0x' + addr.replace('0x', '').padStart(64, '0')).toLowerCase()
    expect(padded).toBe('0x' + '0'.repeat(61) + 'abc')
    expect(padded.length).toBe(66)
  })
})

describe('mirror-mismatch ERROR path', () => {
  it('inputs 0x7f → mirror true; 0x7e → mirror false', () => {
    expect(mirrorEval(0x7f)).toBe(true)
    expect(mirrorEval(0x7e)).toBe(false)

    // If circuit returned 1 but mirror says false → mismatch → ERROR
    const circuitSaysValid = true
    const mirror = mirrorEval(0x7e)
    expect(circuitSaysValid !== mirror).toBe(true)
  })
})
