import { isAddress } from 'viem'

export class AddressError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AddressError'
  }
}

/**
 * Accepts 0x… or XKO… (prefix case-insensitive).
 * Rejects "XKO0x…" (both prefixes combined).
 * Returns a lowercase 0x-prefixed address validated with viem isAddress.
 */
export function normalizeAddress(input: string): `0x${string}` {
  const trimmed = input.trim()
  if (!trimmed) throw new AddressError('Address is required')

  let hexPart: string

  if (/^0x/i.test(trimmed)) {
    hexPart = trimmed.slice(2)
  } else if (/^xko/i.test(trimmed)) {
    const rest = trimmed.slice(3)
    if (/^0x/i.test(rest)) {
      throw new AddressError(
        'Invalid address: use XKO… or 0x… but not both together (XKO0x… is not valid)',
      )
    }
    hexPart = rest
  } else {
    throw new AddressError('Address must start with 0x or XKO')
  }

  const candidate = `0x${hexPart.toLowerCase()}` as `0x${string}`

  if (!isAddress(candidate, { strict: false })) {
    throw new AddressError('Invalid address: must be exactly 40 hex characters after the prefix')
  }

  return candidate
}

/**
 * Formats a stored lowercase 0x address for display.
 * 'xko' → replaces the 0x prefix with XKO (hex part stays lowercase).
 */
export function formatAddress(addr: string, format: 'hex' | 'xko'): string {
  if (format === 'xko') return 'XKO' + addr.slice(2)
  return addr
}
