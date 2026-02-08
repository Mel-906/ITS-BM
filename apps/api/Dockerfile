# ==============================================================
# Stage 1: Install dependencies
# ==============================================================
FROM node:20-alpine AS deps

RUN corepack enable && corepack prepare pnpm@9 --activate

WORKDIR /app

# Copy workspace config and package.json files first (cache layer)
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

RUN pnpm install --frozen-lockfile

# ==============================================================
# Stage 2: Build
# ==============================================================
FROM deps AS build

COPY tsconfig.base.json ./
COPY packages/shared/ ./packages/shared/
COPY apps/api/ ./apps/api/

RUN pnpm --filter @its-bm/shared build && \
    pnpm --filter @its-bm/api build

# ==============================================================
# Stage 3: Migration runner (one-shot container)
# ==============================================================
FROM deps AS migrate

COPY tsconfig.base.json ./
COPY packages/shared/ ./packages/shared/
COPY apps/api/ ./apps/api/

RUN pnpm --filter @its-bm/shared build

WORKDIR /app/apps/api

CMD ["npx", "tsx", "src/db/migrate.ts"]

# ==============================================================
# Stage 4: Production
# ==============================================================
FROM node:20-alpine AS production

RUN corepack enable && corepack prepare pnpm@9 --activate

RUN addgroup -g 1001 -S appgroup && \
    adduser -S appuser -u 1001 -G appgroup

WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

RUN pnpm install --frozen-lockfile --prod

COPY --from=build /app/apps/api/dist ./apps/api/dist

RUN mkdir -p /var/lib/its-bm/covers && \
    chown -R appuser:appgroup /var/lib/its-bm/covers

USER appuser
WORKDIR /app/apps/api

EXPOSE 3000

CMD ["node", "dist/main.js"]
