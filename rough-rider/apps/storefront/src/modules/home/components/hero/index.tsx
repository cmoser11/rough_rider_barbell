import Image from "next/image"

import { BRAND } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const Hero = () => {
  return (
    <section className="cow-print border-b-2 border-ink">
      <div className="content-container py-12 small:py-20">
        <div className="rr-card mx-auto max-w-3xl flex flex-col small:flex-row items-center gap-8 p-6 small:p-10 bg-bone">
          <Image
            src={BRAND.logo}
            alt="Rough Rider Barbell Club logo"
            width={220}
            height={220}
            className="w-32 h-32 small:w-56 small:h-56 rounded-full border-4 border-ink object-cover shrink-0"
            priority
          />
          <div className="flex flex-col items-center small:items-start text-center small:text-left gap-4">
            <span className="rr-tag">Barbell Club Merch</span>
            <h1 className="font-western text-4xl small:text-5xl leading-tight">
              Rough Rider
            </h1>
            <p className="font-display uppercase tracking-wider text-saddle text-lg">
              {BRAND.tagline}
            </p>
            <p className="text-base text-ink/80 max-w-md">
              Tees, hoodies, hats and gear from the club. Rep it at the gym and
              everywhere else.
            </p>
            <div className="flex flex-wrap gap-3 justify-center small:justify-start">
              <LocalizedClientLink href="/store" className="rr-btn-primary">
                Shop now
              </LocalizedClientLink>
              <LocalizedClientLink href="/drops" className="rr-btn-secondary">
                Upcoming drops
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
