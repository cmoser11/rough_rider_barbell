"use client"

import { usePathname, useSearchParams } from "next/navigation"
import Script from "next/script"
import { Suspense, useEffect, useRef } from "react"

/**
 * Meta (Facebook/Instagram) Pixel. Renders nothing unless
 * NEXT_PUBLIC_META_PIXEL_ID is set, so local development sends no data.
 */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID

type Fbq = (...args: unknown[]) => void

export function trackMetaEvent(event: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined" || !META_PIXEL_ID) {
    return
  }
  const fbq = (window as unknown as { fbq?: Fbq }).fbq
  fbq?.("track", event, params)
}

function PageViews() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const first = useRef(true)

  useEffect(() => {
    // The base snippet already tracks the first page view.
    if (first.current) {
      first.current = false
      return
    }
    trackMetaEvent("PageView")
  }, [pathname, searchParams])

  return null
}

export default function MetaPixel() {
  if (!META_PIXEL_ID) {
    return null
  }
  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID}');
fbq('track', 'PageView');`}
      </Script>
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
    </>
  )
}

/** Fires a Meta event once when it mounts. Usable from server components. */
export function TrackMetaEvent({
  event,
  params,
}: {
  event: string
  params?: Record<string, unknown>
}) {
  const sent = useRef(false)
  useEffect(() => {
    if (!sent.current) {
      sent.current = true
      trackMetaEvent(event, params)
    }
  }, [event, params])
  return null
}
