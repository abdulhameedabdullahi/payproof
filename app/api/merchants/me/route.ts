import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req)
    if (!session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const merchant = await prisma.merchant.findUnique({
      where: { id: session.merchantId },
      include: {
        requests: {
          orderBy: { createdAt: 'desc' },
          include: {
            verifications: { orderBy: { createdAt: 'desc' } },
          },
        },
      },
    })

    if (!merchant) return NextResponse.json({ error: 'Merchant not found' }, { status: 404 })

    // Confirm session address still matches stored address (guard against address reassignment)
    if (merchant.address !== session.address) {
      return NextResponse.json({ error: 'Session address mismatch' }, { status: 403 })
    }

    // Return merchant data without exposing the secret
    const { secret: _, ...merchantPublic } = merchant
    return NextResponse.json(merchantPublic)
  } catch (err) {
    console.error('[GET /api/merchants/me]', err)
    return NextResponse.json({ error: 'Failed to load dashboard' }, { status: 500 })
  }
}
