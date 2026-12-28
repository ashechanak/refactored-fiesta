FROM node:24-bookworm-slim AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY server.mjs ./
COPY src ./src
COPY migrations ./migrations
COPY public ./public
COPY scripts ./scripts
COPY test ./test
COPY .railway/railway.ts ./.railway/railway.ts
# Test synthetic data before packaging. Do not ship the SDK or fixtures.
RUN node --test && npm prune --omit=dev --ignore-scripts --no-audit --no-fund && node scripts/build.mjs /release

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production VEDZORA_HOST=0.0.0.0 VEDZORA_PORT=3000 VEDZORA_DB=/app/data/vedzora.sqlite
COPY --from=build --chown=node:node /release/ ./
RUN mkdir -p /app/data /app/backups && chown node:node /app/data /app/backups
USER node
EXPOSE 3000
CMD ["node","scripts/railway-start.mjs","--container"]
