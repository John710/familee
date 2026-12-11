# syntax=docker/dockerfile:1
#
# Familee - building the application into a single container
#
# Postgres and traefik already run on the server, so only the
# application itself is built here. The result is an Alpine-based image
# with a standalone Next.js build: nothing inside but the server bundle
# and the native modules it needs, without dev dependencies.
#
# Build:  docker compose build
# Start:  docker compose up -d
#
# On start the container brings the schema up to the version of the image:
# scripts/entrypoint.mjs runs db/migrate.mjs before the server starts
# (SKIP_MIGRATIONS=1 skips it) and generates BETTER_AUTH_SECRET into the data
# directory when unset. The compose file keeps a psql-based tools service
# under the tools profile for the demo seed and the smoke tests.

# ─── Shared base ────────────────────────────────────────────────────
# The image is named in FROM itself, not through an ARG: Dependabot reads only a literal FROM
# (.github/dependabot.yml) and proposes the next Node release here.
FROM node:26-alpine AS base

# libc6-compat is required by native modules (sharp) on musl systems.
RUN apk add --no-cache libc6-compat

ENV NEXT_TELEMETRY_DISABLED=1

# ─── Dependencies ───────────────────────────────────────────────────
FROM base AS deps
WORKDIR /app

# The manifests only: the dependency layer is rebuilt when package.json
# or the lock file changes, not on every edit of the code.
COPY package.json package-lock.json ./

# The lock file is committed, so the install is exactly the pinned tree: a
# missing lock file is an error, not a reason to resolve the versions anew.
RUN npm ci

# ─── Build ──────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# The build never connects to the database, but the src/db module checks
# that the variable is present on import - hence a deliberately fake value
# so that `next build` does not fail. At run time the real one comes from .env.
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
ENV BETTER_AUTH_SECRET=build-time-placeholder-not-used-at-runtime
ENV BETTER_AUTH_URL=https://build.invalid
ENV NODE_ENV=production

RUN npm run build

# ─── Final image ────────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    MEDIA_ROOT=/data/media

# tini forwards signals properly: `docker compose stop` shuts Node.js down
# in an orderly way instead of hitting the timeout.
RUN apk add --no-cache tini

# The photographs directory is the mount point of the familee_media volume.
# Its owner is the built-in node user (uid 1000) that comes with the image.
RUN mkdir -p /data/media && chown node:node /data && chown -R node:node /data/media

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# postgres.js is bundled into the server chunk, so the standalone output has no
# node_modules/postgres of its own. The migration runner loads the package
# directly, so it gets a copy here (the package has no dependencies).
COPY --from=deps --chown=node:node /app/node_modules/postgres ./node_modules/postgres

# The SQL travels with the image: the entry point applies db/migrations before
# the server starts, so a deploy is `pull` and `up -d` with no migrate step of
# its own. The seed is kept for the demo.
COPY --from=builder --chown=node:node /app/db/migrations ./db/migrations
COPY --from=builder --chown=node:node /app/db/migrate.mjs ./db/migrate.mjs
COPY --from=builder --chown=node:node /app/db/seed.sql ./db/seed.sql
COPY --from=builder --chown=node:node /app/scripts/entrypoint.mjs ./scripts/entrypoint.mjs

USER node
EXPOSE 3000

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "scripts/entrypoint.mjs"]
