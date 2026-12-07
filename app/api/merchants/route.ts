import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { normalizeAddress } from '@/lib/address'

const schema = z.object({
  name: z.string().min(1).max(100),
  address: z.string().transform((v, ctx) => {
    try {
      return normalizeAddress(v)
    } catch (e) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: e instanceof Error ? e.message : 'Invalid address' })
      return z.NEVER
    }
  }),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, address } = schema.parse(body)

    const existing = await prisma.merchant.findUnique({ where: { address } })
    if (existing) {
      return NextResponse.json({ error: 'Address already registered' }, { status: 409 })
    }

    const secret = randomBytes(32).toString('hex')
    const merchant = await prisma.merchant.create({
      data: { name, address, secret },
    })

    return NextResponse.json({ merchantId: merchant.id, secret }, { status: 201 })
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0]?.message ?? 'Validation error' }, { status: 400 })
    }
    console.error('[POST /api/merchants]', err)
    return NextResponse.json({ error: 'Failed to create merchant — please try again' }, { status: 500 })
  }
}
