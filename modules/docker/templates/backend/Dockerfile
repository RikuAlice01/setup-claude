FROM node:22-slim AS base
WORKDIR /app

FROM base AS builder
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM base AS runner
ENV NODE_ENV=production
# Also set here, not only in compose: a container started any other way must not run UTC.
ENV TZ={{TZ}}
RUN groupadd --system --gid 1001 app && useradd --system --uid 1001 --gid app app
COPY --from=prod-deps --chown=app:app /app/node_modules ./node_modules
COPY --from=builder --chown=app:app /app/dist ./dist
COPY --from=builder --chown=app:app /app/package.json ./
RUN mkdir -p media && chown app:app media
USER app
EXPOSE {{BACKEND_PORT}}
# The backend must answer GET /health with 200.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "require('http').get('http://localhost:{{BACKEND_PORT}}/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
CMD ["node", "dist/server.js"]
