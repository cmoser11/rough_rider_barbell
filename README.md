# Rough Rider Barbell Club — Merch Store

Online store for Rough Rider Barbell Club merch: a branded storefront you can link from Instagram, an admin dashboard for products, orders and inventory, and **drops** (scheduled releases with "notify me" signups that launch on their own).

Built on [Medusa](https://medusajs.com) (open-source commerce engine) with a Next.js storefront.

```
rough_rider_barbell/
  Logo/                     brand logo (source file)
  docker-compose.yml        local Postgres + Redis
  rough-rider/              the app (Turborepo)
    apps/backend/           Medusa: API, admin dashboard, drops, emails
    apps/storefront/        Next.js storefront (what customers see)
```

## Running it locally

You need Node 22+ and Docker Desktop (running). From this folder:

```bash
docker compose up -d
```

That starts Postgres (port 5432) and Redis (port 6379) in the background, reachable only from this computer. They restart with Docker Desktop, and data is kept between runs. Then:

```bash
cd rough-rider && npm install && npm run dev
```

- Store: http://localhost:8000
- Admin: http://localhost:9000/app (login in `LOCAL_ADMIN_LOGIN.txt`, which git ignores)

`docker compose down` stops the services and keeps the data; `docker compose down -v` also wipes the local database.

First run on a new machine? Copy `apps/backend/.env.template` to `apps/backend/.env` and `apps/storefront/.env.template` to `apps/storefront/.env.local`. Then run `npx medusa db:migrate` in `apps/backend`, which also seeds the US region, shipping and placeholder products. Then create an admin with `npx medusa user -e you@example.com -p <password>` and paste the publishable key from **Settings > Publishable API Keys** into `.env.local`.

## What you can do in the admin

| Task | Where |
|---|---|
| Add or edit products, sizes, colors, photos, prices | Products |
| Set stock counts | Inventory |
| See and fulfill orders, mark shipped with tracking (emails the customer) | Orders |
| Refunds, returns, exchanges | Orders > an order |
| Discount codes and automatic sales | Promotions |
| Customer accounts and order history | Customers |
| Schedule a drop and see who signed up | **Drops** |
| Size guides shown on product pages | **Size charts** |
| Who makes and ships orders (printers, warehouses) | **Distributors** |
| Check a product is ready to sell, pick its size guide and distributor | Products > a product (**Ready to sell**, **Selling setup**) |
| See where an order is with its distributor, retry a failed one | Orders > an order (**Distributors**) |

### Adding a product

Everything lives in one database. A product added in the admin shows up on the site straight away, on its category page and in the right price-range filter.

1. **Products > Create**: title, description, and photos (pick a thumbnail).
2. Add a **Size** option (S, M, L, XL...). Each size becomes a variant. Give every variant a **SKU**, because distributors match items by SKU, and a **USD price**.
3. **Organize**: pick a **category**. This decides which shop page it appears on.
4. **Sales channels**: keep the default channel, or the product won't show on the site.
5. **Stock**: in **Inventory**, set counts at the stockroom or warehouse. Print-on-demand items should have **Manage inventory** turned off, so they never sell out.
6. On the product's page, under **Selling setup**, pick a **size guide** and a **distributor**. Leave the distributor as "Us" to ship it yourself.
7. Check the **Ready to sell** box on the same page, fix anything it flags, then **Publish**.

To add many at once, use **Products > Import** with a CSV file. Export one product first to get the column layout.

### Distributors

Once a distributor is set up, paid orders for its products go to it automatically, and the customer gets the "shipped" email with tracking when it reports back. Failed hand-offs retry on their own and email `ADMIN_ALERT_EMAIL`. Until a real distributor is signed, the **Mock** integration runs the whole flow with fake tracking. [docs/INVENTORY_AND_FULFILLMENT.md](docs/INVENTORY_AND_FULFILLMENT.md) covers how it works and how to connect a real one.

A low-stock email goes to `ADMIN_ALERT_EMAIL` each morning for anything with `LOW_STOCK_THRESHOLD` (default 5) or fewer left.

### Running a drop

1. Create the drop's products in **Products** and leave them as **Draft**.
2. Go to **Drops > Create drop**: title, launch date/time, status **Upcoming**, and tick the products.
3. Share `/us/drops/<handle>` on Instagram. Fans see a countdown and blurred teaser photos, and can tap **Notify me**.
4. At launch time, the server publishes the products, flips the page to **Shop the drop** and emails everyone who signed up. **Launch now** does the same immediately.
5. Signups can be exported as CSV from the drop's page.

## Instagram

- **Link in bio:** https://rough-rider-barbell.vercel.app/us/links. It's a fast, phone-first page with the current drop, the shop and best sellers.
- **Sharing:** product and drop links show the product image and title when shared (Open Graph tags).
- **Instagram Shopping (product tags in posts):** in Meta Commerce Manager, add a data feed pointing to https://rough-rider-barbell.vercel.app/api/meta-feed.xml. It refreshes hourly.
- **Ads and analytics:** set your Meta Pixel ID as `NEXT_PUBLIC_META_PIXEL_ID` on Vercel. The storefront then reports page views, product views, add-to-cart and purchases.

## The live site

| | Where it runs | URL |
|---|---|---|
| Store | Vercel, project `rough-rider-barbell` | https://rough-rider-barbell.vercel.app |
| Admin and API | Railway, project `rough-rider-barbell`, service `backend` | https://backend-production-ded5d2a9.up.railway.app/app |
| Database and Redis | Railway, same project (private network only) | none |

The production admin login is in `PRODUCTION_ADMIN_LOGIN.txt`, which git ignores. Its email can't receive mail, so invite your real email in **Settings > Users**.

### Deploying changes

Both services deploy from the `main` branch on GitHub (`cmoser11/rough_rider_barbell`). Push to `main` and:

- **Vercel** rebuilds the store, live in about 2 minutes.
- **Railway** rebuilds the backend if anything under `rough-rider/apps/backend/` changed, live in about 3–5 minutes. Database migrations run on startup.

Anything pushed to `main` goes straight to customers, so try changes locally first. A failed build doesn't replace the running version, so the site stays up; check the build log in the Vercel or Railway dashboard.

Settings that matter if you ever rebuild a service:

- **Vercel:** Root Directory `rough-rider/apps/storefront`, Node 22. Environment variables from `apps/storefront/.env.template`.
- **Railway backend:** Root Directory `rough-rider`, Watch Paths `/rough-rider/apps/backend/**`, and the variable `RAILWAY_DOCKERFILE_PATH=apps/backend/Dockerfile`. `DATABASE_URL` is `${{Postgres.DATABASE_URL}}?sslmode=disable` and `REDIS_URL` is `${{Redis.REDIS_URL}}?family=0`. The other variables are listed in `apps/backend/.env.template`. To create an admin on a fresh database, set `MEDUSA_ADMIN_EMAIL` and `MEDUSA_ADMIN_PASSWORD`, deploy once, then delete both.

### Before taking real orders

Create these accounts, add the keys as variables on Railway or Vercel, and the next deploy picks them up:

1. **Stripe:** payments, including Apple Pay and Google Pay. Set `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` on Railway and `NEXT_PUBLIC_STRIPE_KEY` on Vercel. In the admin, open **Settings > Regions > United States** and add the Stripe payment provider. Test with card `4242 4242 4242 4242` before switching to live keys. Until then, checkout only offers a manual test payment that charges nothing.
2. **Resend:** sends order, shipping and drop emails (until it's set up, emails are only logged). Verify your domain, then set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` on Railway.
3. **Cloudflare R2:** stores product photos. Set the `S3_*` variables on Railway. Without them, uploaded photos are lost whenever the backend redeploys.
4. **Vercel plan:** the free Hobby plan is for non-commercial sites. A store taking sales needs Vercel Pro ($20/month).

Railway costs roughly $5–20/month after the trial credit.

### Adding your domain later

Buy the domain anywhere, then:

- Point `www` (or the bare domain) at Vercel: Vercel > Project > Settings > Domains shows the DNS record to add.
- Point `api.yourdomain.com` at Railway: Railway > backend > Settings > Networking > Custom Domain.
- Update the URLs: on Vercel, `NEXT_PUBLIC_BASE_URL` and `NEXT_PUBLIC_MEDUSA_BACKEND_URL`. On Railway, `MEDUSA_BACKEND_URL`, `STOREFRONT_URL`, `STORE_CORS`, `ADMIN_CORS` and `AUTH_CORS`. Then redeploy both, and update the Instagram bio link and the Meta feed URL.

## Not done yet

- **Sales tax:** the US tax region has no rates, so checkout charges $0 tax. Turn on Stripe Tax, or add rates per state in **Settings > Tax Regions**, before launch.
- **Shipping labels:** orders you ship yourself are marked shipped by hand with a tracking number. Buying labels inside the admin (Shippo or ShipStation) is not wired up.
- **A real distributor:** only the Mock integration exists. Each real one (Printful, ShipBob...) needs an adapter file; see [docs/INVENTORY_AND_FULFILLMENT.md](docs/INVENTORY_AND_FULFILLMENT.md).
- **SMS drop alerts:** phone numbers and SMS consent are collected, but texts are not sent yet (Twilio would be the next step).
- **Real product photos:** every product uses the logo as a placeholder. Upload photos per product in the admin, after setting up Cloudflare R2.

## Tests

```bash
cd rough-rider/apps/backend
DB_USERNAME=postgres DB_PASSWORD=postgres npm run test:integration:http
```

These cover the drops API (listing, signup deduplication, validation, launch), size charts, and the distributor flow on the Mock integration: hand-off, retries, webhook shipments and warehouse stock sync.
