import type { Metadata } from "next"
import { Geist_Mono, Figtree } from "next/font/google"

import "./globals.css"
import { Toaster } from "@/components/ui/sonner"
import { ThemeProvider } from "@/components/theme-provider"
import { O2sApiBridge } from "@/components/o2s-api-bridge"
import { QueryProvider } from "@/components/query-provider"
import { ServerWaitIndicator } from "@/components/server-wait-indicator"
import { cn } from "@/lib/utils";

const figtree = Figtree({ subsets: ['latin'], variable: '--font-sans' })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: {
    default: "O2S · Order To Ship",
    template: "%s · O2S",
  },
  description:
    "Garment manufacturing from costing and buyer orders to factory production and shipment.",
  applicationName: "O2S",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, "font-sans", figtree.variable)}
    >
      <body suppressHydrationWarning>
        <O2sApiBridge />
        <ThemeProvider>
          <QueryProvider>{children}</QueryProvider>
        </ThemeProvider>
        <Toaster richColors closeButton />
        <ServerWaitIndicator />
      </body>
    </html>
  )
}
