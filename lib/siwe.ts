// Pure field-validation helpers — no DB or network calls, fully testable.

export interface NonceRecord {
  value: string
  expiresAt: Date
  used: boolean
}

export interface SiweFieldParams {
  messageDomain: string
  messageNonce: string
  expectedDomain: string
  nonce: NonceRecord
}

export function checkSiweFields(
  p: SiweFieldParams,
): { ok: true } | { ok: false; reason: string } {
  if (p.nonce.used) return { ok: false, reason: 'Nonce already used' }
  if (new Date() > p.nonce.expiresAt) return { ok: false, reason: 'Nonce expired' }
  if (p.messageNonce !== p.nonce.value) return { ok: false, reason: 'Nonce mismatch' }
  if (p.messageDomain !== p.expectedDomain)
    return {
      ok: false,
      reason: `Domain mismatch: message says "${p.messageDomain}", expected "${p.expectedDomain}"`,
    }
  return { ok: true }
}

// Signature recovery (wraps viem so tests can mock it)
import { recoverMessageAddress } from 'viem'

export async function verifySiweSignature(params: {
  message: string
  signature: `0x${string}`
  expectedAddress: string
}): Promise<boolean> {
  try {
    const recovered = await recoverMessageAddress({
      message: params.message,
      signature: params.signature,
    })
    return recovered.toLowerCase() === params.expectedAddress.toLowerCase()
  } catch {
    return false
  }
}
