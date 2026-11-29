# Debian-based image (not alpine). better-sqlite3 13 has no prebuilt binary
# download step: it compiles with node-gyp, so the build stage needs
# python3, make and g++. The final image stays slim without those tools.

# --- Build stage: install and compile dependencies ---
FROM node:22-slim AS deps

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# --- Runtime stage ---
FROM node:22-slim

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Data folder owned by the non-root "node" user, so the named volume inherits it
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node

ENV NODE_ENV=production
EXPOSE 3000

CMD ["npm", "start"]
