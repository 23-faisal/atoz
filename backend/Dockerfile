# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json ./
# The backend lockfile is gitignored, so install from the tracked manifest.
# The package.json override pins nodemon's transitive minimatch in dev; this
# production image installs runtime dependencies only.
RUN npm install --omit=dev --no-audit --no-fund

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=10000

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY scripts ./scripts

# Run as the unprivileged node user. The app does not write to the image.
USER node

EXPOSE 10000
CMD ["node", "src/index.js"]
