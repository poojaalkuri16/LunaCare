import type { Metadata, Viewport } from 'next'
import { Cormorant_Garamond, DM_Sans } from 'next/font/google'
import { Toaster } from 'sonner'
import './globals.css'

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
})

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'LunaCare — Understand your body. Embrace your rhythm.',
    template: '%s · LunaCare',
  },
  description:
    'A gentle, private wellness space to understand your cycles, nourish your body with Indian food, track symptoms and notice the patterns that help you feel better.',
  applicationName: 'LunaCare',
  generator: 'v0.app',
  keywords: ['PCOS', 'period tracker', 'wellness', 'nutrition', 'cycle tracking', 'symptom journal'],
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  colorScheme: 'light',
  themeColor: '#faf8f4',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${cormorant.variable} bg-background`}>
      <body className="font-sans text-foreground">
        {children}
        <Toaster
          position="top-center"
          theme="light"
          toastOptions={{
            classNames: {
              toast: 'rounded-2xl border border-border bg-popover text-popover-foreground shadow-lg font-sans',
              title: 'text-sm font-medium',
              description: 'text-xs text-muted-foreground',
            },
          }}
        />
      </body>
    </html>
  )
}
