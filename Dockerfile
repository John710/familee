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

# в”Ђв”Ђв”Ђ Shared base в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
# The image is named in FROM itself, not through an ARG: Dependabot reads only a literal FROM
# (.github/dependabot.yml) and proposes the next Node release here.
FROM --platform=$BUILDPLATFORM golang:1.27-alpine AS notifications
WORKDIR /sender
COPY tools/shoutrrr/go.mod tools/shoutrrr/go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY tools/shoutrrr/*.go ./
ARG TARGETARCH
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=linux GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /familee-shoutrrr .

FROM node:26-alpine3.25 AS base

# libc6-compat is required by native modules (sharp) on musl systems.
RUN apk add --no-cache ca-certificates libc6-compat tini

ENV NEXT_TELEMETRY_DISABLED=1

# в”Ђв”Ђв”Ђ Dependencies в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
FROM base AS deps
WORKDIR /app

# The manifests only: the dependency layer is rebuilt when package.json
# or the lock file changes, not on every edit of the code.
COPY package.json package-lock.json ./

# The lock file is committed, so the install is exactly the pinned tree: a
# missing lock file is an error, not a reason to resolve the versions anew.
# better-sqlite3 is a native module: in case there is no prebuild for
# node:26-alpine it is compiled here (the tools never reach the final image).
RUN apk add --no-cache python3 make g++
COPY scripts/stage-drivers.mjs ./scripts/stage-drivers.mjs
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --fund=false && \
    node scripts/stage-drivers.mjs /drivers postgres mysql2 better-sqlite3 drizzle-orm && \
    rm -rf node_modules/better-sqlite3 && \
    cp -a /drivers/better-sqlite3 node_modules/better-sqlite3

# в”Ђв”Ђв”Ђ Build в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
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

# The version this build carries into the footer: CI passes the git tag number
# (with any beta suffix) so a beta image does not pretend to be the release.
# Empty outside CI: next.config.ts falls back to package.json.
ARG FAMILEE_VERSION=
ENV FAMILEE_VERSION=$FAMILEE_VERSION

RUN npm run build
COPY --from=deps /drivers /drivers
RUN node scripts/stage-standalone.mjs

# в”Ђв”Ђв”Ђ Final image в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
FROM alpine:3.25 AS runner
RUN apk upgrade --no-cache && apk add --no-cache ca-certificates libc6-compat libatomic libstdc++ tini && \
    addgroup -S -g 1000 node && adduser -S -D -u 1000 -G node node
COPY --from=base /usr/local/bin/node /usr/local/bin/node
ARG SOURCE_REVISION=
LABEL org.opencontainers.image.revision=$SOURCE_REVISION
WORKDIR /app
COPY --from=notifications /familee-shoutrrr /usr/local/bin/familee-shoutrrr

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    MEDIA_ROOT=/data/media

# tini forwards signals properly: `docker compose stop` shuts Node.js down
# in an orderly way instead of hitting the timeout.


# The photographs directory is the mount point of the familee_media volume.
# Its owner is the built-in node user (uid 1000) that comes with the image.
RUN mkdir -p /data/media /app/data /app/.next/cache && chown node:node /data && chown -R node:node /data/media /app/data /app/.next/cache

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /standalone-runtime ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# The SQL travels with the image: the entry point applies the migrations of the
# active dialect before the server starts, so a deploy is `pull` and `up -d`
# with no migrate step of its own. The seed is kept for the demo.
COPY --from=builder --chown=node:node /app/db/migrations ./db/migrations
COPY --from=builder --chown=node:node /app/db/migrations-sqlite ./db/migrations-sqlite
COPY --from=builder --chown=node:node /app/db/migrations-mysql ./db/migrations-mysql
COPY --from=builder --chown=node:node /app/db/migrate.mjs ./db/migrate.mjs
COPY --from=builder --chown=node:node /app/db/seed.sql ./db/seed.sql
COPY --from=builder --chown=node:node /app/scripts/entrypoint.mjs ./scripts/entrypoint.mjs
COPY --from=builder --chown=node:node /app/scripts/runtime-env.mjs ./scripts/runtime-env.mjs
COPY --from=builder --chown=node:node /app/scripts/runtime-start.mjs ./scripts/runtime-start.mjs
COPY --from=builder --chown=node:node /app/src/lib/env-parsers.mjs ./src/lib/env-parsers.mjs

VOLUME /app/data /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node -e "const port=process.env.PORT?.trim()||'3000';fetch('http://127.0.0.1:'+port+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "scripts/entrypoint.mjs"]
