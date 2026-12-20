# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Render passes service environment variables as Docker build arguments.
# Prefer an explicit VITE_API_URL; otherwise derive the same-origin `/api`
# path, which nginx proxies to API_HOST at runtime.
ARG VITE_API_URL=""
ARG API_HOST=""
ARG VITE_API_TIMEOUT_MS=""
RUN if [ -z "$VITE_API_URL" ] && [ -n "$API_HOST" ]; then \
      VITE_API_URL="/api"; \
    fi; \
    if [ -z "$VITE_API_URL" ]; then \
      echo "VITE_API_URL or API_HOST build arg is required" >&2; \
      exit 1; \
    fi; \
    export VITE_API_URL; \
    if [ -n "$VITE_API_TIMEOUT_MS" ]; then export VITE_API_TIMEOUT_MS; fi; \
    npm run build

FROM nginxinc/nginx-unprivileged:1.30-alpine
# The entrypoint uses envsubst on /etc/nginx/templates/*.template and exposes
# the container's nameservers as NGINX_LOCAL_RESOLVERS for the nginx resolver.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=true
ENV API_SCHEME=https
ENV API_HOST=localhost
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 10000
