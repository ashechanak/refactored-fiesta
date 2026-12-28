FROM node:24-bookworm-slim AS check
WORKDIR /bridge
COPY forward.mjs readiness.mjs forward.test.mjs ./
USER node
RUN node --test forward.test.mjs

FROM node:24-bookworm-slim
WORKDIR /bridge
COPY --from=check /bridge/readiness.mjs ./
COPY start.mjs ./
USER node
CMD ["node","start.mjs"]
