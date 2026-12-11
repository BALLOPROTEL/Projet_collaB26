FROM node:24-alpine3.24 AS builder

WORKDIR /app

RUN npm config set fetch-retries 6 \
 && npm config set fetch-retry-mintimeout 20000 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-timeout 300000

COPY apps/api/package.json apps/api/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY apps/api/src ./src

FROM alpine:3.24 AS runtime

RUN apk upgrade --no-cache \
 && apk add --no-cache libstdc++ libatomic ca-certificates dumb-init \
 && addgroup -g 1000 node \
 && adduser -D -u 1000 -G node node

WORKDIR /app

COPY --from=builder /usr/local/bin/node /usr/local/bin/node
COPY --from=builder --chown=1000:1000 /app/package.json /app/package.json
COPY --from=builder --chown=1000:1000 /app/node_modules /app/node_modules
COPY --from=builder --chown=1000:1000 /app/src /app/src

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

USER node

CMD ["dumb-init", "node", "src/server.js"]
