import { SignJWT, jwtVerify, type JWTPayload } from 'jose'
import type { NextRequest } from 'next/server'

export const SESSION_COOKIE = 'pp_session'
const SEVEN_DAYS_S = 60 * 60 * 24 * 7

export interface SessionPayload extends JWTPayload {
  merchantId: string
  address: string
}

function signingKey() {
  const raw = process.env.SESSION_SECRET
  if (!raw || raw.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SESSION_SECRET must be set to 32+ characters in production')
    }
    // Dev fallback — not secure, but lets the app run without .env setup
    return new TextEncoder().encode('dev-fallback-secret-change-in-prod!!')
  }
  return new TextEncoder().encode(raw)
}

export async function createSession(payload: { merchantId: string; address: string }): Promise<string> {
  return new SignJWT({ merchantId: payload.merchantId, address: payload.address })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(signingKey())
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey())
    if (typeof payload.merchantId !== 'string' || typeof payload.address !== 'string') return null
    return payload as SessionPayload
  } catch {
    return null
  }
}

export async function getSession(req: NextRequest): Promise<SessionPayload | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value
  if (!token) return null
  return verifySession(token)
}

export function sessionCookieOptions() {
  return {
    httpOnly: true as const,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: SEVEN_DAYS_S,
    path: '/',
  }
}
