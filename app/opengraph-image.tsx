import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const alt = 'PayProof — Verify every payment'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#0B1730',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif',
          gap: 24,
        }}
      >
        {/* Shield icon */}
        <svg width="96" height="96" viewBox="0 0 128 128">
          <path d="M64 8 111 25v34c0 29-18 49-47 61C35 108 17 88 17 59V25L64 8Z" fill="#FFFFFF" />
          <path d="M64 19 100 32v27c0 22-13 38-36 49-23-11-36-27-36-49V32l36-13Z" fill="#0B1730" />
          <path d="m42 64 14 14 31-33" fill="none" stroke="#22C55E" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
        </svg>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div style={{ color: '#FFFFFF', fontSize: 72, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1 }}>
            PayProof
          </div>
          <div style={{ color: '#94A3B8', fontSize: 32, fontWeight: 400 }}>
            Verify every payment.
          </div>
          <div style={{ color: '#64748B', fontSize: 22, marginTop: 4 }}>
            Stop trusting screenshots. Verify the transaction.
          </div>
        </div>

        {/* X Layer badge */}
        <div
          style={{
            marginTop: 8,
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 999,
            padding: '8px 24px',
            color: '#94A3B8',
            fontSize: 18,
          }}
        >
          X Layer · TapeOut Circuit · Chain 196
        </div>
      </div>
    ),
    { ...size }
  )
}
