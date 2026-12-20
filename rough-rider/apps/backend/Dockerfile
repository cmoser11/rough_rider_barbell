# Production image for the Medusa backend. Build from the monorepo root:
#   docker build -f apps/backend/Dockerfile .
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/storefront/package.json apps/storefront/
RUN npm ci --workspace=@dtc/backend --include-workspace-root --no-audit --no-fund

COPY apps/backend apps/backend
ARG MEDUSA_BACKEND_URL
ENV MEDUSA_BACKEND_URL=$MEDUSA_BACKEND_URL
RUN cd apps/backend && npx medusa build

FROM node:22-alpine
WORKDIR /server
ENV NODE_ENV=production

COPY --from=build /app/apps/backend/.medusa/server ./
RUN npm install --omit=dev --no-audit --no-fund
COPY apps/backend/static ./static
COPY apps/backend/docker-start.sh ./docker-start.sh

EXPOSE 9000
CMD ["sh", "./docker-start.sh"]
