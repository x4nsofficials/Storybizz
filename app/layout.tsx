import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Storybizz CRM',
  description: 'AI-powered CRM for the Storybizz team',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
