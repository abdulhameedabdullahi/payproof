import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { parseUnits } from 'viem'
import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'

const schema = z.object({
  secret: z.string().length(64).optional(),
  amount: z.string().regex(/^\d+(\.\d+)?$/, 'Must be a positive decimal number'),
  asset: z.enum(['OKB', 'USDT0']),
  note: z.string().max(200).optional(),
})

function generateRef(): string {
  return 'PP-' + randomBytes(4).toString('hex').toUpperCase().slice(0, 5)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { secret, amount, asset, note } = schema.parse(body)

    // Resolve merchant via session cookie OR secret — at least one must be valid
    let merchantId: string

    const session = await getSession(req)
    if (session) {
      merchantId = session.merchantId
    } else if (secret) {
      const m = await prisma.merchant.findUnique({ where: { secret } })
      if (!m) return NextResponse.json({ error: 'Invalid secret' }, { status: 401 })
      merchantId = m.id
    } else {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    if (asset === 'USDT0' && !process.env.USDT0_ADDRESS) {
      return NextResponse.json({ error: 'USDT0 not configured on this instance' }, { status: 400 })
    }

    const decimals = asset === 'OKB' ? 18 : 6
    const amountBaseUnits = parseUnits(amount, decimals).toString()

    let ref: string
    for (;;) {
      ref = generateRef()
      const exists = await prisma.paymentRequest.findUnique({ where: { ref } })
      if (!exists) break
    }

    const request = await prisma.paymentRequest.create({
      data: { ref, merchantId, asset, amount, amountBaseUnits, note },
    })

    return NextResponse.json({ ref: request.ref, id: request.id }, { status: 201 })
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0]?.message ?? 'Validation error' }, { status: 400 })
    }
    console.error('[POST /api/requests]', err)
    return NextResponse.json({ error: 'Failed to create request — please try again' }, { status: 500 })
  }
}
