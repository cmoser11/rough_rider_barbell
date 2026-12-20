import { Suspense } from "react"
import Image from "next/image"

import { BRAND } from "@lib/brand"
import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import Search from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"

export default async function Nav() {
  const [regions, locales, currentLocale] = await Promise.all([
    listRegions().then((regions: StoreRegion[]) => regions),
    listLocales(),
    getLocale(),
  ])

  return (
    <div className="sticky top-0 inset-x-0 z-50 group">
      <div className="bg-ink text-bone text-center text-[11px] font-semibold uppercase tracking-[0.2em] py-1.5 px-4">
        Official club merch
      </div>
      <header className="relative h-16 mx-auto border-b-2 border-ink bg-bone">
        <nav className="content-container text-ink flex items-center justify-between w-full h-full text-sm font-semibold uppercase tracking-wider">
          <div className="flex-1 basis-0 h-full flex items-center gap-x-8">
            <div className="h-full small:hidden">
              <SideMenu
                regions={regions}
                locales={locales}
                currentLocale={currentLocale}
              />
            </div>
            <div className="hidden small:flex items-center gap-x-8 h-full">
              <LocalizedClientLink href="/store" className="hover:text-saddle">
                Shop
              </LocalizedClientLink>
              <LocalizedClientLink href="/drops" className="hover:text-saddle">
                Drops
              </LocalizedClientLink>
            </div>
          </div>

          <div className="flex items-center h-full">
            <LocalizedClientLink
              href="/"
              className="flex items-center gap-3"
              data-testid="nav-store-link"
            >
              <Image
                src={BRAND.logoSmall}
                alt=""
                width={40}
                height={40}
                className="rounded-full border-2 border-ink"
                priority
              />
              <span className="font-western text-lg leading-none normal-case tracking-normal hidden xsmall:block">
                Rough Rider
              </span>
            </LocalizedClientLink>
          </div>

          <div className="flex items-center gap-x-6 h-full flex-1 basis-0 justify-end">
            <Search />
            <div className="hidden small:flex items-center gap-x-6 h-full">
              <LocalizedClientLink
                className="hover:text-saddle"
                href="/account"
                data-testid="nav-account-link"
              >
                Account
              </LocalizedClientLink>
            </div>
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="hover:text-saddle flex gap-2"
                  href="/cart"
                  data-testid="nav-cart-link"
                >
                  Cart (0)
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </nav>
      </header>
    </div>
  )
}
