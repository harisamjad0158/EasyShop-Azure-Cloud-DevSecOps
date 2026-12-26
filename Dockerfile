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

# Distroless: no shell, no package manager. The same image runs the web server
# (default command) and the catalogue import (scripts/migrate-data.ts).
FROM gcr.io/distroless/nodejs24-debian13@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/scripts/migrate-data.ts ./scripts/migrate-data.ts
COPY --from=builder /app/.db/db.json ./.db/db.json
# Files belong to root and are read-only for the app user (also runAsUser 1001 in Kubernetes).
USER 1001:1001
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3000/api/health?ready=1').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
ENTRYPOINT ["/nodejs/bin/node"]
CMD ["server.js"]
