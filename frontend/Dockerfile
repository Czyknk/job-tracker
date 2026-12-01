# The app for everyday use: the production build served by nginx, which also passes /api on to the backend, so the
# browser sees one address (and the refresh cookie stays same-site)

# Step 1: build the frontend (Node, the version CI uses)
FROM node:24-alpine AS builder
WORKDIR /app

# Dependencies first, so a code change does not reinstall them
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# The version shown in Settings: the commit and its date, passed in by the scripts (scripts/windows) through Compose
ARG APP_VERSION=
ARG APP_DATE=
RUN VITE_APP_VERSION="$APP_VERSION" VITE_APP_DATE="$APP_DATE" npm run build

# Step 2: serve the static files (nginx, stable line)
FROM nginx:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
