# syntax=docker/dockerfile:1
# Build from the repository root:
#   docker build -f apps/api/Dockerfile -t vk-mart-api .
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared-types/package.json packages/shared-types/
RUN npm ci

COPY apps/api apps/api
COPY packages packages
RUN npm --workspace apps/api run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared-types/package.json packages/shared-types/
RUN npm ci --omit=dev --workspace apps/api --include-workspace-root && npm cache clean --force

COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/src/database apps/api/src/database
COPY apps/api/scripts apps/api/scripts

WORKDIR /app/apps/api
EXPOSE 3000
# Run pending SQL migrations, then start the API.
CMD ["sh", "-c", "node scripts/migrate.mjs && node dist/main.js"]
