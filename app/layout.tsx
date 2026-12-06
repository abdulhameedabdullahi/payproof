import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains',
  subsets: ['latin'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'PayProof — Verify every payment',
  description: 'Stop trusting screenshots. PayProof checks the real transaction on X Layer and a public TapeOut circuit makes the decision.',
  openGraph: {
    title: 'PayProof — Verify every payment',
    description: 'Stop trusting screenshots. Verify the transaction.',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PayProof — Verify every payment',
    description: 'Stop trusting screenshots. Verify the transaction.',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-page text-[#0F172A] antialiased font-sans">
        {children}
      </body>
    </html>
  )
}
