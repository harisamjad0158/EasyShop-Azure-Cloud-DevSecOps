# syntax=docker/dockerfile:1
ARG NODE_VERSION=24.24.0

FROM node:${NODE_VERSION}-trixie-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM node:${NODE_VERSION}-trixie-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production NODE_OPTIONS=--max-old-space-size=2048
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Distroless: no shell, no package manager. Wolfi instead of Debian 13, whose glibc has
# no fix for CVE-2026-146838. Node is the official binary. The same image runs the web server
# (default command), the catalogue import (scripts/migrate-data.ts) and the daily clean-up (scripts/retention.ts).
FROM cgr.dev/chainguard/glibc-dynamic@sha256:8d154854285799e1f29d173513103a977f92d5445dd67477cda6d81c63f6042d AS runtime
COPY --from=dependencies /usr/local/bin/node /nodejs/bin/node
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/scripts/migrate-data.ts /app/scripts/retention.ts ./scripts/
COPY --from=builder /app/.db/db.json ./.db/db.json
# Files belong to root and are read-only for the app user (also runAsUser 1001 in Kubernetes).
USER 1001:1001
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3000/api/health?ready=1').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
ENTRYPOINT ["/nodejs/bin/node"]
CMD ["server.js"]
