FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev && npx prisma generate

FROM base AS run
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/package.json /app/next.config.ts ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/messages ./messages
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/src/i18n ./src/i18n
# The seed script uses this.
COPY --from=build --chown=node:node /app/src/lib/accession.ts ./src/lib/accession.ts
USER node
EXPOSE 3004
# Migrations run on every start; already-applied ones are skipped.
CMD ["sh", "-c", "npx prisma migrate deploy && exec npx next start -p 3004"]
