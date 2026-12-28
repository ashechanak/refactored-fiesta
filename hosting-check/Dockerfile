FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-fund --no-audit
COPY --chown=node:node public ./public
COPY --chown=node:node src ./src
COPY --chown=node:node migrations ./migrations
COPY --chown=node:node server.mjs probe.mjs access.sha256 ./
USER node
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node","probe.mjs"]
