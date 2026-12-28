# ---- Build stage ----
FROM node:22-alpine AS builder
WORKDIR /app

# Copy root workspace files
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY packages ./packages

# Install all workspace deps
RUN npm ci

# Copy server source + tsconfig
COPY apps/server/src apps/server/src
COPY apps/server/tsconfig.json apps/server/tsconfig.json

# Build TypeScript -> dist
RUN npm run build -w apps/server

# ---- Runtime stage ----
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/server/package.json apps/server/package.json
COPY --from=builder /app/apps/server/dist apps/server/dist

WORKDIR /app/apps/server
EXPOSE 3001

CMD ["node", "dist/index.js"]