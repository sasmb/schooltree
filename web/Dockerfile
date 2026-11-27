FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG CONFIG=api
RUN npx ng build --configuration ${CONFIG}

FROM caddy:2-alpine
COPY --from=build /app/dist/web/browser /srv
COPY Caddyfile /etc/caddy/Caddyfile
