interface FooterProps {
  circuitId?: string
  isMock?: boolean
}

export default function Footer({ circuitId, isMock }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 py-5 px-4 mt-auto">
      <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-400">
        {isMock && (
          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-600 border border-amber-200 px-2 py-0.5 rounded-full font-medium">
            <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
            Mock circuit mode
          </span>
        )}
        {circuitId && !isMock && (
          <span className="font-mono">circuit #{circuitId}</span>
        )}
        <span>PayProof · X Layer &amp; TapeOut</span>
        <a
          href="https://github.com"
          target="_blank"
          rel="noreferrer"
          className="hover:text-slate-600 transition-colors"
        >
          GitHub
        </a>
        <span>© 2026</span>
      </div>
    </footer>
  )
}
