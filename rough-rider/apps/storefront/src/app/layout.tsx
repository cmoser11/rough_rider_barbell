import MetaPixel from "@lib/analytics/meta-pixel"
import { getBaseURL } from "@lib/util/env"
import { Metadata, Viewport } from "next"
import { Alfa_Slab_One, Inter, Rye } from "next/font/google"
import "styles/globals.css"

const display = Alfa_Slab_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
})

const western = Rye({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-western",
  display: "swap",
})

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: "Rough Rider Barbell Club",
    template: "%s | Rough Rider Barbell Club",
  },
  description:
    "Official merch from Rough Rider Barbell Club. Tees, hoodies, hats and gear for people who lift heavy.",
  openGraph: {
    siteName: "Rough Rider Barbell Club",
    type: "website",
  },
}

export const viewport: Viewport = {
  themeColor: "#0B0B0B",
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-mode="light"
      className={`${display.variable} ${western.variable} ${sans.variable}`}
    >
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body className="bg-bone text-ink font-sans antialiased">
        <main className="relative">{props.children}</main>
        <MetaPixel />
      </body>
    </html>
  )
}
