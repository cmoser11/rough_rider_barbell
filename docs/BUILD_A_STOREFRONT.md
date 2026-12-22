# How to build a merch storefront like Rough Rider

This guide walks through building an online store for a new brand, from an empty folder to a live site you can link from Instagram. It covers the same stack as Rough Rider Barbell Club:

- **Medusa v2** runs the backend: products, inventory, cart, checkout, orders, discounts, and an admin dashboard.
- **Next.js** runs the storefront, the site customers see.
- **Postgres and Redis** store the data. They run in Docker on your laptop and are hosted on Railway in production.
- **Stripe** takes payments, **Resend** sends email, and **Cloudflare R2** stores product photos.
- **Railway** hosts the backend and **Vercel** hosts the storefront. Both redeploy every time you push to GitHub.

There are two ways to start:

- **Path A: copy this repo.** This is the fastest route. Branding, drops, the Instagram link page, the Meta feed, and the deploy setup are already built. You swap in the new brand.
- **Path B: start from scratch.** Use this route if the new brand needs a very different store. Steps 1 and 2 below cover it, and the rest of the guide applies to both paths.

Plan on one day for a branded test store on Path A, and a few days on Path B.

---

## 0. What you need first

**On your computer:**

- Node.js 22 or newer (`node -v`)
- Docker Desktop. Its command-line tool is at `/Applications/Docker.app/Contents/Resources/bin` if `docker` isn't found.
- Git, plus a GitHub account

**Accounts.** All of these have free tiers. Create them under the new brand's email if it has one.

| Service | What it does | When you need it |
|---|---|---|
| GitHub | Stores the code and triggers deploys | Day 1 |
| Railway | Hosts the backend, Postgres and Redis (about $5–20/month) | Deploy |
| Vercel | Hosts the storefront | Deploy |
| Stripe | Payments. Use test mode until launch | Checkout |
| Resend | Order and drop emails | Before real orders |
| Cloudflare R2 | Product image storage | Before real orders |
| Meta Business | Instagram Shopping and Pixel | Optional, later |

**From the brand:**

- Logo, ideally a square PNG or SVG plus a wide version
- Brand colors: main, accent and background
- Fonts, or a description of the look you want
- Product list with names, prices, sizes and colors, stock counts, and photos
- Instagram handle, a shipping origin address, and shipping prices

---

## 1. Create the project

### Path A: copy Rough Rider

```bash
cp -R ~/Desktop/rough_rider_barbell ~/Desktop/new_brand_store
```

```bash
cd ~/Desktop/new_brand_store && rm -rf .git rough-rider/.vercel rough-rider/node_modules rough-rider/.env.local PRODUCTION_ADMIN_LOGIN.txt && git init
```

Then delete the old secrets. Copy each `.env.template` to a fresh `.env` (backend) or `.env.local` (storefront) instead of reusing Rough Rider's files. **Never reuse Rough Rider's keys, database or Railway/Vercel projects.**

Rename the monorepo folder if you want, for example `rough-rider/` to `new-brand/`. If you do, update the paths in `README.md`, `docker-compose.yml`, and the deploy settings in step 8.

### Path B: start from scratch

```bash
npx create-medusa-app@latest new-brand --with-nextjs-starter
```

This creates a Medusa backend and the official Next.js starter storefront. To get the same layout as Rough Rider (one repo with `apps/backend` and `apps/storefront` under Turborepo), use Medusa's DTC starter, or move the two folders into `apps/` and add a root `package.json` with npm workspaces.

---

## 2. Run it locally

**1. Start Postgres and Redis.** Rough Rider's `docker-compose.yml` runs Postgres 17 and Redis 7 bound to `127.0.0.1` only. On Path A, change the database name in it to match the new brand.

```bash
docker compose up -d
```

**2. Configure the backend.** In `apps/backend/.env`, copied from `.env.template`:

- Set `DATABASE_URL` to the new database name, for example `postgres://postgres:postgres@localhost:5432/new_brand_store`.
- Set `JWT_SECRET` and `COOKIE_SECRET` to long random strings (`openssl rand -hex 32`).
- Set `STORE_TIMEZONE` to the brand's timezone.

**3. Install and set up the database.** The seed script in `src/migration-scripts/` runs with the migrations, so this step also adds sample products.

```bash
npm install
```

```bash
cd apps/backend && npx medusa db:setup
```

**4. Create an admin user.**

```bash
npx medusa user -e you@example.com -p 'a-strong-password'
```

**5. Connect the storefront.** Start the backend with `npm run dev` from the monorepo root. Open `http://localhost:9000/app`, log in, and go to **Settings → Publishable API Keys**. Copy the key into `apps/storefront/.env.local` as `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.

**6. Run everything.**

```bash
npm run dev
```

- Store: http://localhost:8000
- Admin: http://localhost:9000/app

---

## 3. Rebrand the storefront

On Path A, almost all of the branding is in a few files. Search for the old name to catch the rest:

```bash
grep -rli "rough rider" apps --include=*.ts --include=*.tsx --include=*.css | grep -v node_modules
```

| What | Where |
|---|---|
| Name, tagline, Instagram link, logo paths | `apps/storefront/src/lib/brand.ts` |
| Logo and pattern images | `apps/storefront/public/brand/` |
| Colors and font names | `apps/storefront/tailwind.config.js` (the `colors` and `fontFamily` blocks) |
| Font loading, site title, social preview defaults | `apps/storefront/src/app/layout.tsx` |
| Background textures and global styles | `apps/storefront/src/styles/globals.css` |
| Home page hero | `apps/storefront/src/modules/home/components/hero/` |
| Header, footer and mobile menu | `apps/storefront/src/modules/layout/` |
| Instagram link-in-bio page | `apps/storefront/src/app/[countryCode]/links/page.tsx` |
| Email text and sender name | `apps/backend/src/modules/resend/templates.ts` |
| Seed products and store name | `apps/backend/src/migration-scripts/initial-data-seed.ts` |
| Favicon, phone icon, default share image | `apps/storefront/src/app/icon.png`, `apple-icon.png`, `opengraph-image.jpg` |

**Design tips for an Instagram-driven store:**

- **Design for phones first.** Most visitors arrive through Instagram's in-app browser on a phone. Check every page at a 375px-wide viewport.
- **Keep the brand's look but make it easy to read.** Use a bold display font for headings and a plain sans-serif for prices, sizes and checkout.
- **Make the first screen sell.** It should show the logo, the current drop or best seller, and a "Shop" button.
- **Size social previews at 1200×630.** Every product page should have a good Open Graph image, because that is what appears when someone shares a link in a DM.

---

## 4. Add the real products

You can add products by hand in the admin under **Products → Create**: title, description, photos, options such as Size and Color, variants with prices, and stock. Put them in a collection such as "Merch" so they show up on the store page.

For a big catalog, edit the seed script (`initial-data-seed.ts`) and re-seed a fresh database, or use the admin's CSV import.

Also set these up in the admin:

- **Regions:** at least one (for example, US / USD) with Stripe as the payment provider.
- **Shipping:** a stock location (the address you ship from) and shipping options (for example, Standard $6, and free over $75).
- **Sales channel:** products must be in the sales channel tied to the storefront's publishable key, or they won't appear.

**Photos.** Square shots at 1600px or larger on a plain background look best in the product grid. Instagram images often can't be downloaded while logged out, so ask the brand for the original files.

---

## 5. Keep or change the custom features

These are built into Rough Rider. On Path A you can keep them, restyle them, or delete them.

**Drops, with "notify me" signups:**

- Backend: `apps/backend/src/modules/drops/`, `api/store/drops`, `api/admin/drops`, `workflows/drops`, `jobs`, and `subscribers`
- Storefront: `app/[countryCode]/(main)/drops/` and `modules/drops/`
- How it works: you create a drop in the admin with a launch time and products. Fans sign up on the drop page. At launch, a scheduled job publishes the products and emails everyone who signed up.

**Instagram tools:**

- `/us/links` is the link-in-bio page. Put this URL in the Instagram bio.
- `/api/meta-feed.xml` is a product feed for Meta Commerce Manager. It lets you tag products in Instagram posts once a Meta Business account is set up.
- The Meta Pixel turns on when you set `NEXT_PUBLIC_META_PIXEL_ID`.

**Size guides, distributors and the "ready to sell" check:**

- Backend: `modules/sizing/`, `modules/distributor/`, `workflows/sizing`, `workflows/distributors`, the `*-distributor` subscribers and jobs, and `api/hooks/distributors`
- Admin: **Size charts** and **Distributors** pages, plus widgets on product and order pages
- [INVENTORY_AND_FULFILLMENT.md](INVENTORY_AND_FULFILLMENT.md) explains the whole setup and how to connect a real printer or warehouse.

**If you started from scratch (Path B),** you can copy these folders across. A Medusa module needs to be registered in `medusa-config.ts`, and it needs its migrations to run with `npx medusa db:migrate`.

---

## 6. Turn on Stripe test payments

1. In the Stripe dashboard, switch to **Test mode** and copy the `sk_test_...` and `pk_test_...` keys.
2. Locally, set `STRIPE_API_KEY` in `apps/backend/.env` and `NEXT_PUBLIC_STRIPE_KEY` in `apps/storefront/.env.local`. Restart the dev servers.
3. In the admin, go to **Settings → Regions**, open your region, and set the payment provider to **Stripe** (`pp_stripe_stripe`).
4. Test checkout with card `4242 4242 4242 4242`, any future expiry date and any CVC. The order should appear in the admin, and stock should go down.

`medusa-config.ts` only loads the Stripe provider when `STRIPE_API_KEY` is set. Without the key, checkout shows no payment option.

To set keys on the live site, `scripts/set-stripe-keys.sh` asks for them without showing them on screen. It saves them locally, on Railway and on Vercel. Update the Railway service name and Vercel project inside the script for the new brand.

Optional: in Stripe, go to **Settings → Payment methods** and turn off methods you don't want, such as WeChat Pay and Klarna.

---

## 7. Put it on GitHub

```bash
git add -A && git commit -m "Initial storefront for New Brand"
```

```bash
gh repo create new-brand-store --private --source=. --push
```

Before the first push, check that `git status` shows no `.env` or `.env.local` files. Both `.gitignore` files are set to ignore them.

---

## 8. Deploy

### Backend on Railway

1. Create a new Railway project. Add **Postgres** and **Redis** from the template list, then add a service from your GitHub repo and name it `backend`.
2. In the backend service's **Settings**:
   - **Root Directory:** `rough-rider` (or your renamed monorepo folder)
   - **Watch Paths:** `/rough-rider/apps/backend/**`, so storefront-only changes don't rebuild the backend
   - Add the variable `RAILWAY_DOCKERFILE_PATH=apps/backend/Dockerfile`
3. Add these variables to the backend service:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}?sslmode=disable` |
   | `REDIS_URL` | `${{Redis.REDIS_URL}}?family=0` |
   | `JWT_SECRET`, `COOKIE_SECRET` | New random strings |
   | `MEDUSA_BACKEND_URL` | The Railway public URL, for example `https://backend-production-xxxx.up.railway.app` |
   | `STORE_CORS`, `AUTH_CORS` | The Vercel URL (add it once you have it) |
   | `ADMIN_CORS` | The Railway URL |
   | `STOREFRONT_URL` | The Vercel URL |
   | `MEDUSA_ADMIN_EMAIL`, `MEDUSA_ADMIN_PASSWORD` | For the first boot only. Delete both after you can log in. |

4. Under **Networking**, generate a public domain for the backend.
5. Deploy. On startup, `docker-start.sh` runs the database migrations, which also seed the store the first time. It then creates the admin user and starts the server. Check that `https://<backend>/health` returns OK.
6. Log in at `https://<backend>/app`, then copy the publishable key from **Settings → Publishable API Keys**.

**Gotchas we hit:**

- Without `?sslmode=disable`, the backend times out connecting to Railway's internal Postgres.
- Without `?family=0`, Redis can fail to connect over Railway's private network.
- An empty Root Directory makes Railway report that it couldn't find the Dockerfile.
- Changes made in Railway's dashboard don't take effect until you click **Deploy** (or **Apply**).

### Storefront on Vercel

1. Import the GitHub repo into Vercel.
2. In **Settings → General**, set:
   - **Root Directory:** `rough-rider/apps/storefront`
   - **Framework:** Next.js
   - **Node.js version:** 22.x
   - Turn on **Include files outside the root directory**
3. In **Settings → Environment Variables (Production)**, add:

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | The Railway backend URL |
   | `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | From the live admin |
   | `NEXT_PUBLIC_BASE_URL` | The Vercel URL |
   | `NEXT_PUBLIC_DEFAULT_REGION` | `us` |
   | `NEXT_PUBLIC_STORE_TIMEZONE` | The brand's timezone |
   | `NEXT_PUBLIC_STRIPE_KEY` | `pk_test_...` |

   With the Vercel CLI, key-like `NEXT_PUBLIC_` variables need `--type config`.

4. Deploy. Then go back to Railway and set `STORE_CORS`, `AUTH_CORS` and `STOREFRONT_URL` to the Vercel URL.

**The backend must be running while Vercel builds.** Pages that fetch products at build time fail if it isn't. That's why the Meta feed route is marked `force-dynamic`.

### After setup

Every push to `main` redeploys automatically: Vercel for storefront changes, and Railway for backend changes.

---

## 9. Check the live site

Run through all of this on your phone, ideally from inside Instagram:

- [ ] The home page loads, with the logo and products visible.
- [ ] On a product page, you can pick a size and add it to the cart.
- [ ] Test checkout with 4242 works, and the order appears in the live admin.
- [ ] `/us/links` looks right on a phone.
- [ ] Pasting a product link in a DM shows an image preview.
- [ ] `/api/meta-feed.xml` lists the products.
- [ ] A test drop goes live on schedule, and the signup email arrives (once Resend is set up).

---

## 10. Before taking real orders

1. **Stripe live mode.** Finish Stripe account activation (business and bank details), then replace both keys with `sk_live_` and `pk_live_`. The key script only accepts test keys, so loosen its checks. Add a webhook in Stripe pointing to `https://<backend>/hooks/payment/stripe_stripe` and set `STRIPE_WEBHOOK_SECRET`.
2. **Email.** Verify a sending domain in Resend, then set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` on Railway. Until then, emails only go to the server log.
3. **Image storage.** Create an R2 bucket with public access and set the `S3_*` variables on Railway. Without it, uploaded images live on the server's disk and are lost on redeploy.
4. **Sales tax.** Set tax rates per region in the admin, or use Stripe Tax.
5. **Policies.** Add shipping, returns, privacy and terms pages.
6. **Vercel Pro.** The free Hobby plan doesn't allow commercial use.
7. **Admin accounts.** Invite real team emails from the admin, and remove the placeholder admin.
8. **Remove test data.** Archive test orders and carts.

---

## 11. Add a custom domain

When the brand buys a domain, for example `shopnewbrand.com`:

1. **Vercel:** add the domain under **Settings → Domains** and follow its DNS instructions.
2. **Railway (optional):** add `api.shopnewbrand.com` as a custom domain on the backend.
3. Update these variables everywhere the old URLs appear:
   - Railway: `STORE_CORS`, `AUTH_CORS`, `STOREFRONT_URL`, plus `MEDUSA_BACKEND_URL` and `ADMIN_CORS` if the backend URL changed
   - Vercel: `NEXT_PUBLIC_BASE_URL`, plus `NEXT_PUBLIC_MEDUSA_BACKEND_URL` if the backend URL changed
4. Redeploy both. Then update the Instagram bio link, the Stripe webhook URL, and the Resend domain.

---

## Quick reference

| Task | Command or place |
|---|---|
| Start local databases | `docker compose up -d` |
| Run the store locally | `npm run dev` (from the monorepo folder) |
| Run database migrations | `cd apps/backend && npx medusa db:migrate` |
| Create an admin | `npx medusa user -e EMAIL -p PASSWORD` |
| Run backend tests | `cd apps/backend && npm run test:integration:http` |
| Deploy | `git push` to `main` |
| Set Stripe keys | `bash scripts/set-stripe-keys.sh` |
| Test card | `4242 4242 4242 4242`, any future date, any CVC |
