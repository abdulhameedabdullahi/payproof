import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { parseSiweMessage } from 'viem/siwe'
import { prisma } from '@/lib/prisma'
import { normalizeAddress } from '@/lib/address'
import { checkSiweFields, verifySiweSignature } from '@/lib/siwe'
import { createSession, sessionCookieOptions, SESSION_COOKIE } from '@/lib/session'

const schema = z.object({
  message: z.string().min(1),
  signature: z.string().regex(/^0x[0-9a-fA-F]+$/, 'Signature must be 0x-prefixed hex'),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { message, signature } = schema.parse(body)

    const parsed = parseSiweMessage(message)

    if (!parsed.address || !parsed.nonce || !parsed.domain) {
      return NextResponse.json({ error: 'Invalid SIWE message: missing required fields' }, { status: 400 })
    }

    // Look up nonce record
    const nonceRecord = await prisma.nonce.findUnique({ where: { value: parsed.nonce } })
    if (!nonceRecord) {
      return NextResponse.json({ error: 'Unknown nonce — request a fresh one' }, { status: 400 })
    }

    // Field checks: nonce expiry, reuse, domain
    const expectedDomain = req.headers.get('host') ?? ''
    const check = checkSiweFields({
      messageDomain: parsed.domain,
      messageNonce: parsed.nonce,
      expectedDomain,
      nonce: nonceRecord,
    })
    if (!check.ok) {
      return NextResponse.json({ error: check.reason }, { status: 400 })
    }

    // Message-level expiry check (belt + suspenders alongside nonce TTL)
    if (parsed.expirationTime && new Date() > parsed.expirationTime) {
      return NextResponse.json({ error: 'SIWE message has expired' }, { status: 400 })
    }

    // Verify signature (ecrecover — covers all OKX/MetaMask EOA wallets)
    const sigValid = await verifySiweSignature({
      message,
      signature: signature as `0x${string}`,
      expectedAddress: parsed.address,
    })
    if (!sigValid) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    // Mark nonce used atomically
    await prisma.nonce.update({ where: { value: parsed.nonce }, data: { used: true } })

    // Find merchant by address (normalize XKO → 0x, then lowercase)
    const address = normalizeAddress(parsed.address).toLowerCase()
    const merchants = await prisma.merchant.findMany({ where: { address } })

    if (merchants.length === 0) {
      return NextResponse.json(
        { error: 'No merchant account for this wallet yet', address },
        { status: 404 },
      )
    }

    // Unique constraint means at most one merchant per address — take first
    const merchant = merchants[0]!

    const token = await createSession({ merchantId: merchant.id, address: merchant.address })

    const response = NextResponse.json({
      merchantId: merchant.id,
      name: merchant.name,
    })
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
    return response
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0]?.message ?? 'Validation error' }, { status: 400 })
    }
    console.error('[POST /api/auth/verify]', err)
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 })
  }
}
