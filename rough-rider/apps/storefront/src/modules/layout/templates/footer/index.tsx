import Image from "next/image"

import { BRAND } from "@lib/brand"
import { listCategories } from "@lib/data/categories"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const SERVICE_LINKS = [
  { label: "Shipping", href: "/shipping" },
  { label: "Returns", href: "/returns" },
  { label: "Contact", href: "/contact" },
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
]

export default async function Footer() {
  const productCategories = await listCategories({
    fields: "id,name,handle,parent_category_id",
  })
  const topCategories = (productCategories ?? [])
    .filter((c) => !c.parent_category_id)
    .slice(0, 6)

  return (
    <footer className="bg-ink text-bone w-full">
      <div className="h-3 cow-print border-y-2 border-ink" aria-hidden />
      <div className="content-container flex flex-col w-full">
        <div className="flex flex-col gap-10 small:flex-row items-start justify-between py-14">
          <div className="flex items-center gap-4">
            <Image
              src={BRAND.logoSmall}
              alt=""
              width={64}
              height={64}
              className="rounded-full border-2 border-bone"
            />
            <div>
              <p className="font-western text-2xl">Rough Rider</p>
              <p className="text-xs uppercase tracking-[0.2em] text-bone/70">
                Barbell Club
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 small:grid-cols-3 gap-10 small:gap-16 text-sm">
            <div className="flex flex-col gap-3">
              <span className="font-display uppercase tracking-wider text-saddle-light">
                Shop
              </span>
              <ul className="flex flex-col gap-2 text-bone/80">
                <li>
                  <LocalizedClientLink href="/store" className="hover:text-bone">
                    All merch
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink href="/drops" className="hover:text-bone">
                    Drops
                  </LocalizedClientLink>
                </li>
                {topCategories.map((c) => (
                  <li key={c.id}>
                    <LocalizedClientLink
                      href={`/categories/${c.handle}`}
                      className="hover:text-bone"
                      data-testid="category-link"
                    >
                      {c.name}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <span className="font-display uppercase tracking-wider text-saddle-light">
                Help
              </span>
              <ul className="flex flex-col gap-2 text-bone/80">
                {SERVICE_LINKS.map((link) => (
                  <li key={link.href}>
                    <LocalizedClientLink href={link.href} className="hover:text-bone">
                      {link.label}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <span className="font-display uppercase tracking-wider text-saddle-light">
                Follow
              </span>
              <ul className="flex flex-col gap-2 text-bone/80">
                <li>
                  <a
                    href={BRAND.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-bone"
                  >
                    Instagram @{BRAND.instagramHandle}
                  </a>
                </li>
                <li>
                  <LocalizedClientLink href="/links" className="hover:text-bone">
                    Link in bio
                  </LocalizedClientLink>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="border-t border-bone/20 py-6 text-xs text-bone/60">
          &copy; {new Date().getFullYear()} {BRAND.name}. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
