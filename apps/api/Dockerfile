FROM node:20-alpine

WORKDIR /app

COPY apps/api/package.json apps/api/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

COPY apps/api/src ./src

ENV PORT=3000
EXPOSE 3000

USER node

CMD ["npm", "start"]