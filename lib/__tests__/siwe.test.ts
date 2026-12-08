import { describe, it, expect, vi } from 'vitest'
import { checkSiweFields, verifySiweSignature, type NonceRecord } from '../siwe'
import { privateKeyToAccount } from 'viem/accounts'
import { createSiweMessage } from 'viem/siwe'

// ── checkSiweFields (pure, no mocks needed) ───────────────────────────────────

describe('checkSiweFields', () => {
  const baseNonce: NonceRecord = {
    value: 'abc123def456',
    expiresAt: new Date(Date.now() + 60_000),
    used: false,
  }

  it('accepts valid fields', () => {
    const r = checkSiweFields({
      messageDomain: 'localhost:3000',
      messageNonce: 'abc123def456',
      expectedDomain: 'localhost:3000',
      nonce: baseNonce,
    })
    expect(r.ok).toBe(true)
  })

  it('rejects expired nonce', () => {
    const r = checkSiweFields({
      messageDomain: 'localhost:3000',
      messageNonce: 'abc123def456',
      expectedDomain: 'localhost:3000',
      nonce: { ...baseNonce, expiresAt: new Date(Date.now() - 1) },
    })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toMatch(/expir/i)
  })

  it('rejects reused nonce', () => {
    const r = checkSiweFields({
      messageDomain: 'localhost:3000',
      messageNonce: 'abc123def456',
      expectedDomain: 'localhost:3000',
      nonce: { ...baseNonce, used: true },
    })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toMatch(/used/i)
  })

  it('rejects wrong domain', () => {
    const r = checkSiweFields({
      messageDomain: 'evil.com',
      messageNonce: 'abc123def456',
      expectedDomain: 'localhost:3000',
      nonce: baseNonce,
    })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toMatch(/domain/i)
  })

  it('rejects nonce value mismatch', () => {
    const r = checkSiweFields({
      messageDomain: 'localhost:3000',
      messageNonce: 'different-nonce',
      expectedDomain: 'localhost:3000',
      nonce: baseNonce,
    })
    expect(r.ok).toBe(false)
  })
})

// ── verifySiweSignature (uses real crypto) ────────────────────────────────────

// Two deterministic Hardhat/Anvil accounts — well-known test keys, no real funds
const SIGNER_PK  = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
const WRONG_PK   = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d'

const signerAccount = privateKeyToAccount(SIGNER_PK)
const wrongAccount  = privateKeyToAccount(WRONG_PK)

function makeSiweMessage(address: `0x${string}`) {
  return createSiweMessage({
    domain: 'localhost:3000',
    address,
    statement: 'Sign in to PayProof.',
    uri: 'http://localhost:3000',
    version: '1',
    chainId: 196,
    nonce: 'testnonce123',
    issuedAt: new Date(),
    expirationTime: new Date(Date.now() + 600_000),
  })
}

describe('verifySiweSignature', () => {
  it('accepts valid signature', async () => {
    const message   = makeSiweMessage(signerAccount.address)
    const signature = await signerAccount.signMessage({ message })

    const result = await verifySiweSignature({
      message,
      signature,
      expectedAddress: signerAccount.address,
    })
    expect(result).toBe(true)
  })

  it('rejects bad signature (signed by wrong key)', async () => {
    const message   = makeSiweMessage(signerAccount.address)
    // Sign with the WRONG key — recovered address won't match signerAccount.address
    const signature = await wrongAccount.signMessage({ message })

    const result = await verifySiweSignature({
      message,
      signature,
      expectedAddress: signerAccount.address,
    })
    expect(result).toBe(false)
  })

  it('rejects garbage signature', async () => {
    const result = await verifySiweSignature({
      message: 'localhost:3000 wants you to sign in…',
      signature: ('0x' + 'aa'.repeat(65)) as `0x${string}`,
      expectedAddress: signerAccount.address,
    })
    expect(result).toBe(false)
  })
})
