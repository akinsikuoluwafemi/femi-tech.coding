# syntax=docker/dockerfile:1

### 1) Dependencies
FROM node:20-alpine AS deps
WORKDIR /app

# Install dependencies based on lockfile for reproducible builds
COPY package.json package-lock.json ./
RUN npm ci

### 2) Build
FROM node:20-alpine AS builder
WORKDIR /app

ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build Next.js (standalone output enabled in next.config.ts)
RUN npm run build

### 3) Production runner (small image)
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Next standalone server
COPY --from=builder /app/.next/standalone ./
# Static assets
COPY --from=builder /app/.next/static ./.next/static
# Public assets
COPY --from=builder /app/public ./public

# If your app needs runtime env vars, pass them at `docker run` time.
EXPOSE 3000

CMD ["node", "server.js"]


