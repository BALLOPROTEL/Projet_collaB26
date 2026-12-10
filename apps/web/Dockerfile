
FROM node:24-alpine3.24 AS build

WORKDIR /app

RUN npm config set fetch-retries 6 \
 && npm config set fetch-retry-mintimeout 20000 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-timeout 300000

COPY apps/web/package.json ./package.json
RUN npm install --no-audit --no-fund
COPY apps/web ./

ARG VITE_API_URL=http://localhost:3000/api
ARG VITE_KEYCLOAK_URL=http://localhost:8082

ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_KEYCLOAK_URL=${VITE_KEYCLOAK_URL}

RUN npm run build

FROM nginx:alpine

RUN apk upgrade --no-cache

COPY --from=build /app/dist /usr/share/nginx/html

RUN sed -i -E 's/listen[[:space:]]+80;/listen 8080;/g; s/listen[[:space:]]+\[::\]:80;/listen [::]:8080;/g' /etc/nginx/conf.d/default.conf

RUN chown -R nginx:nginx /var/cache/nginx \
    /var/log/nginx \
    /etc/nginx/conf.d \
 && touch /var/run/nginx.pid \
 && chown nginx:nginx /var/run/nginx.pid

EXPOSE 8080

USER nginx
