#!/bin/sh
# Container entrypoint: apply migrations (the first boot also seeds the
# store), optionally create an admin user, then start the server.
set -e
npx medusa db:migrate

# One-time admin bootstrap: set both variables, deploy, then remove them.
if [ -n "$MEDUSA_ADMIN_EMAIL" ] && [ -n "$MEDUSA_ADMIN_PASSWORD" ]; then
  npx medusa user -e "$MEDUSA_ADMIN_EMAIL" -p "$MEDUSA_ADMIN_PASSWORD" \
    || echo "Admin user not created (it may already exist)"
fi

exec npx medusa start
