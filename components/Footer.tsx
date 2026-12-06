interface FooterProps {
  circuitId?: string
  isMock?: boolean
}

export default function Footer({ circuitId, isMock }: FooterProps) {
  const circuitMode = process.env.NEXT_PUBLIC_CIRCUIT_MODE

  const showMock = isMock || circuitMode === 'mock'

  return (
    <footer className="border-t border-slate-200 py-5 px-4 mt-auto bg-surface">
      <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-400">
        {showMock && (
          <span className="inline-flex items-center gap-1.5 bg-pending-bg text-pending border border-pending-border px-2.5 py-1 rounded-full font-semibold">
            <span className="w-1.5 h-1.5 bg-pending rounded-full" />
            Mock circuit
          </span>
        )}
        <span>
          Decisions made by TapeOut circuit
          {circuitId ? ` #${circuitId}` : ''} on X Layer
        </span>
        <span className="text-slate-200">·</span>
        <span>© 2026 PayProof</span>
      </div>
    </footer>
  )
}
