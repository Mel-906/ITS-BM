# ==============================================================
# Stage 1: Install dependencies
# ==============================================================
FROM node:20-alpine AS deps

RUN corepack enable && corepack prepare pnpm@9 --activate

WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/

RUN pnpm install --frozen-lockfile

# ==============================================================
# Stage 2: Build
# ==============================================================
FROM deps AS build

COPY tsconfig.base.json ./
COPY packages/shared/ ./packages/shared/
COPY apps/web/ ./apps/web/

RUN pnpm --filter @its-bm/shared build && \
    pnpm --filter @its-bm/web build

# ==============================================================
# Stage 3: Nginx serving static files
# ==============================================================
FROM nginx:1.25-alpine AS production

RUN rm /etc/nginx/conf.d/default.conf

COPY docker/nginx.conf /etc/nginx/conf.d/its-bm.conf

COPY --from=build /app/apps/web/dist /usr/share/nginx/html

RUN mkdir -p /var/lib/its-bm/covers

RUN apk add --no-cache curl

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
