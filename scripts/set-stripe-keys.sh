#!/bin/bash
# Stores Stripe TEST keys for the store without printing them:
#   - apps/backend/.env and apps/storefront/.env.local (local development)
#   - Railway backend variables (live backend; Railway redeploys on its own)
#   - Vercel production variable (needs a redeploy to take effect)
#
# Run from anywhere:  bash scripts/set-stripe-keys.sh
# Keys come from https://dashboard.stripe.com/test/apikeys
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/rough-rider"

set_env_line() { # file key value: replace KEY=..., uncomment "# KEY=", or append
  node -e '
    const fs = require("fs")
    const [file, key, value] = process.argv.slice(1)
    let text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : ""
    const re = new RegExp(`^#?\\s*${key}=.*$`, "m")
    text = re.test(text) ? text.replace(re, `${key}=${value}`) : text.replace(/\n?$/, `\n${key}=${value}\n`)
    fs.writeFileSync(file, text)
  ' "$1" "$2" "$3"
}

echo "Paste each key and press Enter. Nothing will show while you paste."
read -rsp "Secret key (sk_test_...): " SECRET; echo
read -rsp "Publishable key (pk_test_...): " PUBLISHABLE; echo
read -rsp "Webhook signing secret (whsec_..., or just Enter to skip): " WEBHOOK; echo

[[ "$SECRET" == sk_test_* ]] || { echo "That secret key doesn't start with sk_test_. Use test-mode keys. Nothing was saved."; exit 1; }
[[ "$PUBLISHABLE" == pk_test_* ]] || { echo "That publishable key doesn't start with pk_test_. Nothing was saved."; exit 1; }
[[ -z "$WEBHOOK" || "$WEBHOOK" == whsec_* ]] || { echo "The webhook secret should start with whsec_. Nothing was saved."; exit 1; }

echo "Saving locally..."
set_env_line "$APP/apps/backend/.env" STRIPE_API_KEY "$SECRET"
[[ -n "$WEBHOOK" ]] && set_env_line "$APP/apps/backend/.env" STRIPE_WEBHOOK_SECRET "$WEBHOOK"
set_env_line "$APP/apps/storefront/.env.local" NEXT_PUBLIC_STRIPE_KEY "$PUBLISHABLE"

cd "$APP"
echo "Saving on Railway (backend redeploys by itself)..."
RAILWAY_ARGS=(--service backend --set "STRIPE_API_KEY=$SECRET")
[[ -n "$WEBHOOK" ]] && RAILWAY_ARGS+=(--set "STRIPE_WEBHOOK_SECRET=$WEBHOOK")
npx -y @railway/cli variables "${RAILWAY_ARGS[@]}" >/dev/null 2>&1 \
  && echo "  done" || echo "  FAILED: run 'npx @railway/cli login' and try again"

echo "Saving on Vercel..."
# The publishable key is meant to be public (checkout uses it in the browser),
# so it is stored as "config"; Vercel refuses to guess for key-like names.
printf "%s" "$PUBLISHABLE" | npx -y vercel env add NEXT_PUBLIC_STRIPE_KEY --environment production --type config --yes --force >/dev/null 2>&1 \
  && echo "  done" || echo "  FAILED: run 'npx vercel login' and try again"

echo "All set. Tell Claude the keys are in."
