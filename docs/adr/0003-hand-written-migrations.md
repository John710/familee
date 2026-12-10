# 0003. Migrations are hand-written SQL

Status: accepted

## Context

The archive runs on the owner's server with real family data in it. Drizzle can generate a migration
by diffing the schema files against a database — which is exactly the danger: the tool decides what
the difference means, and a dropped or renamed column becomes a destructive statement nobody read.
The live database is not the place to discover that.

## Decision

A migration is a hand-written `.sql` file plus an entry in the journal:

- `drizzle/000N_name.sql` — plain SQL, written by a person, readable in a diff.
- `drizzle/meta/_journal.json` — the matching entry (`idx` increments, `when` grows, `breakpoints`).
- `src/db/schema/*.ts` is kept in step with the SQL by hand; the schema is for the queries, the SQL
  is what runs.
- `drizzle-kit generate` is **not** run against the live database; the entrypoint applies the files
  on start (`scripts/migrate.mjs`), so a restart is a migration.
- A destructive change (a dropped column, a rewrite) is split into steps: add the new column, backfill,
  then remove the old one in a later release.

## Alternatives

- **`drizzle-kit generate` against the live database.** Fast, and it will eventually drop something
  nobody meant to drop.
- **An ORM that syncs the schema on boot.** Same danger, less review.
- **One big initial migration.** Every later change becomes a rewrite of the file that already ran.

## Consequences

- Every migration is reviewed like code, because it is code.
- Writing the SQL by hand means keeping two descriptions of the same table in step — a test compares
  the journal with the files, and a forgotten entry fails the build rather than the server.
- The database on the server is never touched by tooling, which is what lets a release be applied to
  a copy of the data first.
