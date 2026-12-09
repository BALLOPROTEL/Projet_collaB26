FROM node:24-alpine3.24 AS builder

WORKDIR /app

RUN npm config set fetch-retries 6 \
 && npm config set fetch-retry-mintimeout 20000 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-timeout 300000

COPY services/catalog-service/package.json ./package.json

RUN npm install --omit=dev --no-audit --no-fund

COPY services/catalog-service/src ./services/catalog-service/src
COPY services/shared ./services/shared

FROM alpine:3.24 AS runtime

RUN apk upgrade --no-cache \
 && apk add --no-cache libstdc++ libatomic ca-certificates dumb-init \
 && addgroup -g 1000 node \
 && adduser -D -u 1000 -G node node

WORKDIR /app

COPY --from=builder /usr/local/bin/node /usr/local/bin/node
COPY --from=builder --chown=1000:1000 /app /app

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

USER node

CMD ["dumb-init", "node", "services/catalog-service/src/server.js"]
