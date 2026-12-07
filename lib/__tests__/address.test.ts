import { describe, it, expect } from 'vitest'
import { normalizeAddress, formatAddress, AddressError } from '../address'

const ADDR = '0x1234567890abcdef1234567890abcdef12345678'
const HEX_PART = '1234567890abcdef1234567890abcdef12345678'

describe('normalizeAddress', () => {
  it('accepts lowercase 0x address', () => {
    expect(normalizeAddress(ADDR)).toBe(ADDR)
  })

  it('accepts uppercase 0X prefix', () => {
    expect(normalizeAddress('0X' + HEX_PART)).toBe(ADDR)
  })

  it('normalises mixed-case hex after 0x to lowercase', () => {
    expect(normalizeAddress('0x' + HEX_PART.toUpperCase())).toBe(ADDR)
  })

  it('accepts XKO prefix (uppercase)', () => {
    expect(normalizeAddress('XKO' + HEX_PART)).toBe(ADDR)
  })

  it('accepts xko prefix (lowercase)', () => {
    expect(normalizeAddress('xko' + HEX_PART)).toBe(ADDR)
  })

  it('accepts Xko prefix (mixed case)', () => {
    expect(normalizeAddress('Xko' + HEX_PART)).toBe(ADDR)
  })

  it('accepts xKO prefix (mixed case)', () => {
    expect(normalizeAddress('xKO' + HEX_PART)).toBe(ADDR)
  })

  it('normalises hex part after XKO prefix to lowercase', () => {
    expect(normalizeAddress('XKO' + HEX_PART.toUpperCase())).toBe(ADDR)
  })

  it('trims surrounding whitespace', () => {
    expect(normalizeAddress('  ' + ADDR + '  ')).toBe(ADDR)
  })

  it('trims and accepts XKO with whitespace', () => {
    expect(normalizeAddress('  XKO' + HEX_PART + '  ')).toBe(ADDR)
  })

  it('rejects XKO0x… prefix (both prefixes combined)', () => {
    expect(() => normalizeAddress('XKO0x' + HEX_PART)).toThrow(AddressError)
  })

  it('rejects xko0X… prefix (both prefixes, lower+upper)', () => {
    expect(() => normalizeAddress('xko0X' + HEX_PART)).toThrow(AddressError)
  })

  it('rejects address with too few hex chars', () => {
    expect(() => normalizeAddress('0x1234567890abcdef')).toThrow(AddressError)
  })

  it('rejects address with too many hex chars', () => {
    expect(() => normalizeAddress('0x' + HEX_PART + 'aa')).toThrow(AddressError)
  })

  it('rejects non-hex characters after 0x', () => {
    expect(() => normalizeAddress('0x' + 'g'.repeat(40))).toThrow(AddressError)
  })

  it('rejects non-hex characters after XKO', () => {
    expect(() => normalizeAddress('XKO' + 'z'.repeat(40))).toThrow(AddressError)
  })

  it('rejects completely invalid input', () => {
    expect(() => normalizeAddress('not-an-address')).toThrow(AddressError)
  })

  it('rejects empty string', () => {
    expect(() => normalizeAddress('')).toThrow(AddressError)
  })

  it('rejects whitespace-only string', () => {
    expect(() => normalizeAddress('   ')).toThrow(AddressError)
  })
})

describe('formatAddress', () => {
  it('returns address unchanged for hex format', () => {
    expect(formatAddress(ADDR, 'hex')).toBe(ADDR)
  })

  it('returns XKO-prefixed address for xko format', () => {
    expect(formatAddress(ADDR, 'xko')).toBe('XKO' + HEX_PART)
  })

  it('XKO format preserves the hex part exactly', () => {
    const result = formatAddress(ADDR, 'xko')
    expect(result.startsWith('XKO')).toBe(true)
    expect(result.slice(3)).toBe(HEX_PART)
  })
})
