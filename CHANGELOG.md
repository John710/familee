# Changelog

## [Unreleased]

### Removed

- Redis dependency: sessions live in the database, the sign-in attempt counter is in-process,
  and password-reset links are one-time rows in the verification table.

### Changed

- Database writes that used `RETURNING` now go through dialect-agnostic
  insert/update/delete helpers (`src/db/helpers.ts`), ahead of multi-dialect support.
- API errors use the strict suite envelope `{error, message}` with real HTTP statuses
  (401/403/404/400/500) instead of `{ok: false, ...}` at HTTP 200.
- Library and GEDCOM writes are granular REST routes (places, sources, citations, notes,
  gedcom preview/commit) instead of action/step-dispatch endpoints.
- One tracked `docker-compose.yml`; the shell entrypoint is now `scripts/entrypoint.mjs`,
  which also generates `BETTER_AUTH_SECRET` into the data volume when unset.
