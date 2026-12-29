# Changelog

## [Unreleased]

## [0.12.1] - 2026-12-29

- Update npm and Shoutrrr dependencies, add Dependabot coverage for Shoutrrr, and apply Alpine security updates at build time.
- Import distinct GEDCOM files that reuse reference IDs and detect repeated imports.
- Ship only the standalone runtime, required migrations and startup scripts in the container image.

## [0.12.0] - 2026-12-29

- Add mobile navigation within the active family tree.
- Standardize first-run sign-in, profile validation and account recovery.

- Use the shared username and email fields for password registration and prefill the recipient email on new invitation links.

- Show validation errors for invalid name, email or password during initial setup and reject malformed setup requests.
- Sample compose: require `DATABASE_URL` and `BETTER_AUTH_URL` with a clear error when unset, and add `no-new-privileges` plus memory/CPU resource limits to the app and the one-shot tools service, matching the home-server ceilings; every network attachment now carries a static `ipv4_address`.

## [0.11.1] - 2026-12-22

- Prevent vertical clipping of brand names and show hover tooltips only after positioning them.

- Update shared frontend, tooling and notification dependencies and align the GitHub Actions workflow.

## [0.11.0] - 2026-12-21

- Use Russian plural forms in the result of merging duplicate records.

- Connect the shared notification settings to owner-scoped Web Push and Shoutrrr delivery.

- Add dialect-equivalent storage for browser subscriptions and notification delivery settings.

- Package the suite notification sender and prepare persistent data and file secrets for shared delivery settings.

- Use the shared checker for the root message catalogues.

- Use the shared release parser and cache, coalescing concurrent lookups.

- Publish photo rows and variants atomically and preserve the winning files during concurrent uploads.

- Share iCalendar text serialization across Familee and FinApp while retaining existing event IDs and schedules.

- Reject whitespace-only file secrets before fallback generation and isolate SQL fixture child environments from production settings.

- Replace inherited database defaults with isolated per-worker SQLite/data/media fixtures, dummy settings and cleanup; share pure module resolution with the suite.

- Add an offline shared-source manifest gate and cross-repository drift/refresh contracts, including the CPU sampler embedded in HomeBro.

- Share container file-secret loading, runtime and test/release tooling; run web images without root, stage actual native driver closures, and gate tag-only publication on runtime, SQL and notification contracts. Existing volume ownership requires explicit preparation.

- Use dialect-aware photo event/gallery predicates and portable null-last ordering instead of literal PostgreSQL schema names and PostgreSQL-only ordering syntax.

- Separate photo read models and upload ingestion from photo mutations; update consumers directly and preserve SQL, ownership and file-handling behavior without compatibility re-export modules.

- Use shared theme and notification delivery controls across the web apps.

- Use the common profile and settings composition, and keep domain management and notification preferences available.

- Share locale negotiation, catalogue fallback and date/number format settings across the suite; API and UI messages fall back to Russian independently of the default URL language.

- Share header/navigation, profile/language/theme controls, help, notification states and footer across the suite. Add shared React/DOM regression contracts and reuse the modal test fixture. Combine upcoming birthdays and activity notifications in one bell, retain portraits/dates/ages/tree links, and expose existing notification preferences/API keys on the settings page.

- Share database lease/write/error/key orchestration with schema and ID adapters; add real SQLite/PostgreSQL/MySQL driver contracts. Preserve ownership predicates, affected-row checks and migration bytes.

- Keep dropdown Escape handling inside its owning overlay scope, including nested dialogs and palettes; background menus cannot outrank a newly opened sibling modal. Tooltips also follow deeper overlay levels.

- Share accessible modal/focus/scroll-lock behavior, overlay layers, portal tooltips and a sequential confirmation queue across the suite. Pending confirmations cancel on teardown, and repeated events cannot answer the next queued request.

- Share strict environment parsers and baseline response headers; normalize optional OIDC settings and validate the internal port before startup side effects while preserving domain CSP and data formats.

- Align the suite text/binary Git attributes so Windows checkouts keep LF without changing binary assets.

### Fixed

- Use the suite invitation lease state machine for new and existing members. Fence new account creation before credentials, safely undo failed credential creation, and reject stale reservations without deleting existing members or referenced data.

- Invitation revocation and person trash/restore use conditional write counts instead of re-reading predicates changed by the operation; tree ownership and repeated-request checks remain enforced on MySQL.

- Invitation reservation and acceptance check actual write counts instead of re-reading the changed claim predicate on MySQL. Conditional helpers preserve ownership filters and report zero-row updates/deletions honestly; regression coverage includes real invitation-service failures, retries and competing consumers through MySQL SQL/result shapes.

- Bound sign-in counter memory without evicting active limits; share the fixed-window counter and proxy-chain policy with the suite. Ignore forwarded client IPs until trusted proxies are explicitly configured.

- The HomeHub audit fixes, ported: conditional updates on MySQL now report a lost race
  honestly, unique/FK/check violations are recognized on PostgreSQL, MySQL and SQLite
  alike, an invitation is reserved before the invitee's account is created (no orphan
  account when the race is lost), the first administrator is claimed under a database
  lease, and mutating API calls from browsers are origin-checked (`TRUSTED_ORIGINS`
  extends the trusted set).
- The first administrator is also claimed in the database (a unique bootstrap key), the
  entrypoint forwards shutdown signals to the server, and the compose file enables init
  with a shutdown grace period, as in HomeHub.

## [0.10.0] - 2026-12-12

### Added

- OIDC sign-in (genericOAuth) with the suite's first-user choke point and verified-email
  account linking; the provider button appears on the sign-in page when configured.
- TOTP two-factor authentication with backup codes, managed from the profile with a
  verification-code challenge at password sign-in.
- Notifications about tree activity (people, photographs, members, GEDCOM imports) raised
  from the audit log, with a bell in the top bar and per-type switches in the profile.
- Ranked archive search (exact > prefix > substring > subsequence) shared by the Ctrl+K
  palette and tree search, with recent picks and match highlighting in the palette.

### Removed

- Redis dependency: sessions live in the database, the sign-in attempt counter is in-process,
  and password-reset links are one-time rows in the verification table.

### Changed

- Database writes that used `RETURNING` now go through dialect-agnostic
  insert/update/delete helpers (`src/db/helpers.ts`), ahead of multi-dialect support.
- Three database dialects by `DATABASE_URL`: SQLite (zero-config default), PostgreSQL and
  MySQL/MariaDB вЂ” three schema copies, squashed baseline migrations per dialect, the merge
  procedures and denormalized place paths ported to TypeScript, and no transactions
  anywhere. Existing PostgreSQL installs keep their migration history untouched.
- API errors use the strict suite envelope `{error, message}` with real HTTP statuses
  (401/403/404/400/500) instead of `{ok: false, ...}` at HTTP 200.
- Library and GEDCOM writes are granular REST routes (places, sources, citations, notes,
  gedcom preview/commit) instead of action/step-dispatch endpoints.
- One tracked `docker-compose.yml`; the shell entrypoint is now `scripts/entrypoint.mjs`,
  which also generates `BETTER_AUTH_SECRET` into the data volume when unset.
