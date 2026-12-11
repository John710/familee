# Changelog

## [Unreleased]

### Removed

- Redis dependency: sessions live in the database, the sign-in attempt counter is in-process,
  and password-reset links are one-time rows in the verification table.

### Changed

- Database writes that used `RETURNING` now go through dialect-agnostic
  insert/update/delete helpers (`src/db/helpers.ts`), ahead of multi-dialect support.
