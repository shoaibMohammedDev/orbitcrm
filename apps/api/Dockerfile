# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS base
ENV PNPM_HOME="/pnpm" \
    PATH="$PNPM_HOME:$PATH" \
    CI=true \
    TURBO_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat openssl \
 && corepack enable \
 && corepack prepare pnpm@12.21.0 --activate
WORKDIR /app

FROM base AS pruner
COPY . .
RUN pnpm dlx turbo@2.11.13 prune @orbitcrm/api --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ ./
COPY --from=pruner /app/.npmrc ./
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ ./
COPY --from=pruner /app/tsconfig.base.json ./tsconfig.base.json
COPY --from=pruner /app/packages/config ./packages/config
RUN pnpm turbo run build --filter=@orbitcrm/api...
RUN pnpm --filter @orbitcrm/api deploy --prod --legacy /app/out/deploy \
 && rm -rf /app/out/deploy/src /app/out/deploy/test /app/out/deploy/coverage

FROM base AS runner
ENV NODE_ENV=production \
    PORT=3001
WORKDIR /app
RUN addgroup -S -g 1001 nodejs \
 && adduser -S -u 1001 -G nodejs nodejs
COPY --from=builder --chown=nodejs:nodejs /app/out/deploy/ ./
USER nodejs
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/v1/health" > /dev/null || exit 1
CMD ["node", "dist/main.js"]
