interface FooterProps {
  circuitId?: string
  isMock?: boolean
}

export default function Footer({ circuitId, isMock }: FooterProps) {
  const circuitMode = process.env.NEXT_PUBLIC_CIRCUIT_MODE
  const processorAddr = process.env.NEXT_PUBLIC_TAPEOUT_PROCESSOR_ADDRESS
  const explorerBase = process.env.NEXT_PUBLIC_EXPLORER_TX_URL?.replace('/tx/', '/address/') ?? 'https://www.oklink.com/xlayer/address/'

  const showMock = isMock || circuitMode === 'mock'
  const shortProcessor = processorAddr
    ? `${processorAddr.slice(0, 8)}…${processorAddr.slice(-4)}`
    : null

  return (
    <footer className="border-t border-slate-200 py-5 px-4 mt-auto bg-surface">
      <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-400">
        {showMock ? (
          <span className="inline-flex items-center gap-1.5 bg-pending-bg text-pending border border-pending-border px-2.5 py-1 rounded-full font-semibold">
            <span className="w-1.5 h-1.5 bg-pending rounded-full" />
            Mock circuit
          </span>
        ) : (
          <span>
            Decisions made by TapeOut circuit
            {circuitId ? ` #${circuitId}` : ''} on X Layer
            {shortProcessor && processorAddr && (
              <>
                {' · '}
                <a
                  href={`${explorerBase}${processorAddr}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono hover:text-navy-900 transition-colors underline underline-offset-2"
                >
                  {shortProcessor}
                </a>
              </>
            )}
          </span>
        )}
        <span className="text-slate-200">·</span>
        <span>© 2026 PayProof</span>
      </div>
    </footer>
  )
}
