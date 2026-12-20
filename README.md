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

### Running a drop

1. Create the drop's products in **Products** and leave them as **Draft**.
2. Go to **Drops > Create drop**: title, launch date/time, status **Upcoming**, and tick the products.
3. Share `/us/drops/<handle>` on Instagram. Fans see a countdown and blurred teaser photos, and can tap **Notify me**.
4. At launch time, the server publishes the products, flips the page to **Shop the drop** and emails everyone who signed up. **Launch now** does the same immediately.
5. Signups can be exported as CSV from the drop's page.

## Instagram

- **Link in bio:** set it to `https://<your-domain>/links`. It's a fast, phone-first page with the current drop, the shop and best sellers.
- **Sharing:** product and drop links show the product image and title when shared (Open Graph tags).
- **Instagram Shopping (product tags in posts):** in Meta Commerce Manager, add a data feed pointing to `https://<your-domain>/api/meta-feed.xml`. It refreshes hourly.
- **Ads and analytics:** put your Meta Pixel ID in `NEXT_PUBLIC_META_PIXEL_ID`. The storefront then reports page views, product views, add-to-cart and purchases.

## Going live

Create these accounts (all have free or cheap starter tiers), then set the matching variables from the `.env.template` files:

1. **Stripe:** payments, including Apple Pay and Google Pay. Set `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` on the backend and `NEXT_PUBLIC_STRIPE_KEY` on the storefront. In the admin, open **Settings > Regions > United States** and add the Stripe payment provider. Test with card `4242 4242 4242 4242` before you switch to live keys.
2. **Resend:** sends order, shipping and drop emails. Verify your domain, then set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.
3. **Railway** (backend, about $5–20/month): deploy `rough-rider/apps/backend` and add the Postgres and Redis plugins. Set `DATABASE_URL`, `REDIS_URL`, strong random `JWT_SECRET` and `COOKIE_SECRET`, `MEDUSA_BACKEND_URL`, `STOREFRONT_URL` and the CORS variables to your real URLs. Build command: `npm run build`. Start command: `cd .medusa/server && npm install && npx medusa db:migrate && npm run start`.
4. **Cloudflare R2:** stores product photos. Set the `S3_*` variables. Without them, uploads only work on local disk.
5. **Vercel** (storefront, free tier): import the repo with root directory `rough-rider/apps/storefront`, and set the variables from its `.env.template`.

### Adding your domain later

Buy the domain anywhere, then:

- Point `www` (or the bare domain) at Vercel: Vercel > Project > Domains shows the DNS record to add.
- Point `api.yourdomain.com` at Railway: Railway > Service > Settings > Domains.
- Update `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `STOREFRONT_URL`, `MEDUSA_BACKEND_URL` and the CORS variables to the new URLs and redeploy. Update the Instagram bio link and the Meta feed URL.

## Not done yet

- **Sales tax:** the US tax region has no rates, so checkout charges $0 tax. Turn on Stripe Tax, or add rates per state in **Settings > Tax Regions**, before launch.
- **Shipping labels:** orders are marked shipped by hand with a tracking number. Buying labels inside the admin (Shippo or ShipStation) is not wired up.
- **SMS drop alerts:** phone numbers and SMS consent are collected, but texts are not sent yet (Twilio would be the next step).
- **Real product photos:** every product uses the logo as a placeholder. Upload photos per product in the admin.

## Tests

```bash
cd rough-rider/apps/backend
DB_USERNAME=postgres DB_PASSWORD=postgres npm run test:integration:http
```

These cover the drops API: listing, signup deduplication, validation, and launch (publishing products, marking signups notified).
