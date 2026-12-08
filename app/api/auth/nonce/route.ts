import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'

// 10 minutes
const NONCE_TTL_MS = 10 * 60 * 1000

export async function GET() {
  try {
    // Opportunistically prune old nonces (best-effort, ignore failures)
    prisma.nonce
      .deleteMany({ where: { expiresAt: { lt: new Date() } } })
      .catch(() => undefined)

    const value = randomBytes(16).toString('hex')
    const expiresAt = new Date(Date.now() + NONCE_TTL_MS)

    await prisma.nonce.create({ data: { value, expiresAt } })

    return NextResponse.json({ nonce: value })
  } catch (err) {
    console.error('[GET /api/auth/nonce]', err)
    return NextResponse.json({ error: 'Failed to generate nonce' }, { status: 500 })
  }
}
