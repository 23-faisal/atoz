# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Render passes service environment variables as Docker build arguments.
# Prefer an explicit VITE_API_URL; otherwise derive it from the linked API
# service's RENDER_EXTERNAL_HOSTNAME passed as API_HOST.
# The frontend Dockerfile also accepts VITE_API_TIMEOUT_MS as a build arg.
ARG VITE_API_URL=""
ARG API_HOST=""
ARG VITE_API_TIMEOUT_MS=""
RUN if [ -z "$VITE_API_URL" ] && [ -n "$API_HOST" ]; then \
      VITE_API_URL="https://${API_HOST}/api"; \
    fi; \
    if [ -z "$VITE_API_URL" ]; then \
      echo "VITE_API_URL or API_HOST build arg is required" >&2; \
      exit 1; \
    fi; \
    export VITE_API_URL; \
    if [ -n "$VITE_API_TIMEOUT_MS" ]; then export VITE_API_TIMEOUT_MS; fi; \
    npm run build

FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 10000
