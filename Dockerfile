# One container with the API and the web build of the app. A lasting disk or FILE_STORAGE=database is
# needed for uploads. See README, "Пробная версия в интернете".
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contract/package.json packages/contract/
COPY apps/api/package.json apps/api/
COPY apps/mobile/package.json apps/mobile/
COPY apps/site/package.json apps/site/
RUN npm ci
COPY . .
RUN npm run build -w @beauty/api
# An empty address means "the server this page came from".
RUN cd apps/mobile && EXPO_PUBLIC_API_URL= EXPO_NO_TELEMETRY=1 npx expo export --platform web --output-dir /web

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production WEB_DIR=/app/web
COPY package.json package-lock.json ./
COPY packages/contract/package.json packages/contract/
COPY apps/api/package.json apps/api/
COPY apps/site/package.json apps/site/
RUN npm ci --omit=dev -w @beauty/api
COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/migrations apps/api/migrations
COPY apps/api/assets apps/api/assets
COPY --from=build /web web
USER node
EXPOSE 3000
CMD ["sh", "-c", "node apps/api/dist/cli/migrate.js && exec node apps/api/dist/server.js"]
