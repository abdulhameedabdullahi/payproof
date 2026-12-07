import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ secret: string }> }) {
  try {
    const { secret } = await params
    const merchant = await prisma.merchant.findUnique({
      where: { secret },
      include: {
        requests: {
          orderBy: { createdAt: 'desc' },
          include: {
            verifications: { orderBy: { createdAt: 'desc' } },
          },
        },
      },
    })
    if (!merchant) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(merchant)
  } catch (err) {
    console.error('[GET /api/merchants/:secret]', err)
    return NextResponse.json({ error: 'Failed to load dashboard — please try again' }, { status: 500 })
  }
}
