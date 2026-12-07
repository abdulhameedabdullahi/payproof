import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyPayment } from '@/lib/verify'

const schema = z.object({
  ref: z.string().min(1),
  txHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/, 'Invalid tx hash'),
})

// In-memory rate limiter: 10 requests/min per IP
const rateLimitMap = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 })
    return true
  }
  if (entry.count >= 10) return false
  entry.count++
  return true
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: 'Rate limit exceeded — try again in a minute' }, { status: 429 })
  }

  try {
    const body = await req.json()
    const { ref, txHash } = schema.parse(body)
    const result = await verifyPayment(ref, txHash)
    return NextResponse.json(result)
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0]?.message ?? 'Validation error' }, { status: 400 })
    }
    console.error('[POST /api/verify]', err)
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
