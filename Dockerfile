# Leo Smart — Docker-образ застосунку (Next.js standalone).
#
# Збирається на Mac (M1, arm64) під сервер (x86_64):
#   docker build --platform linux/amd64 \
#     --build-arg NEXT_PUBLIC_SUPABASE_URL=... \
#     --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... \
#     -t leo-smart:<git-sha> .
# Простіше — скриптом deploy/build.sh (бере публічні значення з .env.local).
#
# Секрети (SUPABASE_SECRET_KEY) в образ НЕ потрапляють: лише під час запуску з /opt/leo-smart/.env.

ARG NODE_IMAGE=node:24-alpine

# ---------- 1. deps: встановлення пакетів за package-lock.json ----------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: не запускати postinstall (напр. завантаження бінарника Supabase CLI — для збірки не потрібен)
RUN npm ci --ignore-scripts --no-audit --no-fund

# ---------- 2. builder: next build ----------
FROM ${NODE_IMAGE} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Публічні значення (потрапляють у браузер) — «вшиваються» під час збірки
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- 3. runner: лише результат збірки, без root ----------
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Користувач `node` (uid 1000) уже є в офіційному образі Node
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

USER node
EXPOSE 3000

# Docker сам перевіряє /api/health (200 — healthy). wget є в busybox Alpine.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
