import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const v = await prisma.verification.findUnique({
      where: { id },
      include: { request: { include: { merchant: { select: { name: true, address: true } } } } },
    })
    if (!v) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(v)
  } catch (err) {
    console.error('[GET /api/verifications/:id]', err)
    return NextResponse.json({ error: 'Failed to load verification' }, { status: 500 })
  }
}
