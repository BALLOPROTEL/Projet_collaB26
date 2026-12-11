FROM node:24-alpine3.24 AS builder

WORKDIR /app

RUN npm config set fetch-retries 6 \
 && npm config set fetch-retry-mintimeout 20000 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-timeout 300000

COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/package.json
COPY services/api-gateway/package.json ./services/api-gateway/package.json
COPY services/catalog-service/package.json ./services/catalog-service/package.json
COPY services/listing-service/package.json ./services/listing-service/package.json
COPY services/notification-service/package.json ./services/notification-service/package.json

RUN npm ci --workspace @collector/catalog-service --include-workspace-root=false --omit=dev --ignore-scripts --no-audit --no-fund

COPY services/catalog-service/src ./services/catalog-service/src
COPY services/shared ./services/shared

FROM alpine:3.24 AS runtime

RUN apk upgrade --no-cache \
 && apk add --no-cache libstdc++ libatomic ca-certificates dumb-init \
 && addgroup -g 1000 node \
 && adduser -D -u 1000 -G node node

WORKDIR /app

COPY --from=builder /usr/local/bin/node /usr/local/bin/node
COPY --from=builder --chown=1000:1000 /app/package.json /app/package.json
COPY --from=builder --chown=1000:1000 /app/node_modules /app/node_modules
COPY --from=builder --chown=1000:1000 /app/services/catalog-service /app/services/catalog-service
COPY --from=builder --chown=1000:1000 /app/services/shared /app/services/shared

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

USER node

CMD ["dumb-init", "node", "services/catalog-service/src/server.js"]
