import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ ref: string }> }) {
  try {
    const { ref } = await params
    const request = await prisma.paymentRequest.findUnique({
      where: { ref },
      include: { merchant: { select: { name: true, address: true } } },
    })
    if (!request) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(request)
  } catch (err) {
    console.error('[GET /api/requests/:ref]', err)
    return NextResponse.json({ error: 'Failed to load payment request' }, { status: 500 })
  }
}
