
FROM node:20-alpine
WORKDIR /app

RUN npm config set fetch-retries 6 \
 && npm config set fetch-retry-mintimeout 20000 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-timeout 300000

COPY services/catalog-service/package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund

COPY services/catalog-service/src ./services/catalog-service/src
COPY services/shared ./services/shared

ENV PORT=3001
EXPOSE 3001

USER node

CMD ["node", "services/catalog-service/src/server.js"]
