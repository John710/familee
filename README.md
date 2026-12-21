<div align="center">
<p align="center">
  <img src="src/app/icon.svg" alt="Familee" width="180">
</p>

**A family archive on your own server: people, events, places, sources and photographs.**

[![Docker Image](https://ghcr-badge.egpl.dev/john710/familee/size?color=%2344cc11&tag=latest&label=image+size)](https://github.com/John710/familee/pkgs/container/familee)
[![GitHub release](https://img.shields.io/github/v/release/John710/familee?color=%2344cc11)](https://github.com/John710/familee/releases)
[![GitHub Actions](https://img.shields.io/github/actions/workflow/status/John710/familee/docker.yml?label=build)](https://github.com/John710/familee/actions)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[🇷🇺 Русская версия](/README.ru.md)

</div>
---

Familee keeps your family's archive: people, marriages and children, life events with places, sources, notes and photographs. The tree is drawn as cards; a click opens a person for editing.

It runs on your server against the Postgres container already there (it starts none of its own); reach it by IP and port, or behind Traefik over HTTPS. The interface is English by default, Russian at `/ru`.

## What it does

- **People and families.** Names (incl. maiden/married/nickname), sex, birth and death dates — as vague as the sources (“about 1901”) — notes, and life events with places. A family links partners and children; nobody can become their own ancestor.
- **Possible duplicates.** People with the same name (case- and accent-insensitive) are listed on the tree page, filtered by matching birth/death years; merging is manual — you pick the record to keep.
- **A check of the data.** Impossible records (death before birth, a child born before a parent, lifespans over 110 years, future dates…) are gathered on one page with links to the cards; nothing is changed automatically.
- **The tree.** Photo cards top to bottom; a click opens the panel (timeline, notes, album). Focus mode shows one person's ancestors/descendants; choosing yourself shows relations on every card. Living people show their current age, the dead the age they reached.
- **Photographs and files.** A crop-to-square main photo per person, albums in your order, uploads by drag-and-drop or batch, who is in a picture (names follow into the viewer). Documents, recordings and films live in the same albums; the gallery gathers the whole tree's files, with an “Outside the albums” section for orphans.
- **Library.** Places nested inside each other, sources with citations, stories and notes — all searchable.
- **A map of the places.** With latitude/longitude a place lands on the tree map; choosing a person draws the road of their life (numbered stops, listed below). Tiles: OpenStreetMap or your `MAP_TILE_URL`.
- **Birthdays.** The next two weeks across all your trees — bell, home page, tree and people pages. Living people with an exact birth day only, nobody over 110.
- **The project links.** The profile menu — the profile, the language and the sign-out — carries
  "Star on GitHub" and "Report an issue": the repository and its issue list open in a new tab.
- **GEDCOM.** Import up to 25 MB (5.5 / 5.5.1 / 7.0) with a preview; a file person joins an existing one only on matching surname, given name and birth year with no contradictions — everyone else is added new, mergeable later on the duplicates page. Export the whole tree as GEDCOM 7.0.
- **Calendar.** Birthdays and wedding days as an iCalendar feed with the tree's own key (keep it to yourself); only full-date events, living people for birthdays. The same key serves `GET /api/calendar/<token>/birthdays?days=14` for other apps on the home network.
- **Access.** Per-tree members (owner, administrator, co-author, viewer) via invitation links; password resets by administrators; change history for owners/admins; owners can delete a tree.
- **Trash.** Removing a person trashes them intact (data stays, tree stops showing them); editors restore, owners/admins delete for good.

## Screenshots

<table>
  <tr>
    <td><img src="docs/images/tree.png" alt="The family tree" width="300"></td>
    <td><img src="docs/images/tree_card.png" alt="A card in the tree and its panel" width="300"></td>
    <td><img src="docs/images/person.png" alt="A person page: the timeline and the age" width="300"></td>
  </tr>
</table>

## Under the hood

TypeScript on Next.js 16 + React 19, Drizzle over SQLite (the zero-config default), PostgreSQL or MySQL/MariaDB selected by `DATABASE_URL`, better-auth sessions in the database, Tailwind + daisyUI, next-intl, the tree drawn with @xyflow/react (our own layout), photo previews by sharp.

The browser talks to route handlers under `src/app/api` via `fetch` (no server actions); most need a session. Two endpoints serve other machines on the home network with the tree's calendar token instead: the iCalendar feed (`/api/calendar/<token>`) and the birthdays JSON (`/api/calendar/<token>/birthdays`); an unknown token answers as a nonexistent tree.

A person can also issue an **API key** (only its SHA-256 hash and last four characters are stored; shown once, revocable). `Authorization: Bearer <key>` authenticates `GET /api/integrations/birthdays?days=14` (default 14, clamped 1..90) — the feed the [HomeHub](https://github.com/John710/homehub) birthdays widget reads, no browser session needed.

## Server requirements

- Docker with the compose plugin.
- Postgres already running on the server. The Postgres server needs the `pgcrypto`,
  `pg_trgm` and `btree_gin` extensions available.
- The Postgres container must be reachable by name from one Docker network, the one set
  as `DATA_NETWORK`. The application joins that network and connects to it by name.
- Optional: Traefik, if you want HTTPS on a domain. Without it the archive is reached by IP address.
- Optional: a way out to `api.github.com`, so that the footer can announce a newer release. The
  server asks for it, once every six hours at most; without a way out the footer shows its version
  and nothing else, and nothing else about the archive changes.
- Optional: a way out to a tile server, so that the map has its streets. The map is drawn in the
  browser of the person who opens it, and that browser loads the tiles from OpenStreetMap by default,
  without a `Referer` header. Name your own tile server in `MAP_TILE_URL` to keep these requests
  inside your network (see "Settings"). Without a way out the map still opens, with the markers and
  the roads on an empty background.

Apart from these two requests, the archive sends nothing to anyone: the family's records, photographs
and sign-in data are never sent outside the server.

## First run

**1. Database.** Connect to the shared Postgres as a superuser and create a role and a database for
Familee:

```sql
create role familee with login password 'pick_a_password';
create database familee owner familee;
```

Then connect to the `familee` database, still as a superuser, and enable the extensions. An ordinary
role is not allowed to do this:

```sql
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists btree_gin;
```

You can also put the schema into a database you already have. Familee keeps all of its tables in
its own `familee` schema. In that case the role needs the `create` privilege on that database, and
`DATABASE_URL` points at the existing database name.

**2. Configuration.** Copy `.env.example` to `.env`, set its permissions to `600` and fill it in. You
must set `DATABASE_URL` and `DATA_NETWORK`. `BETTER_AUTH_SECRET` may be left empty: the container
generates it into the data volume on first start (or set your own with `openssl rand -base64 48`).

**3. How the archive is reached.** Choose one of two ways in `.env`:

- **By IP address (the default).** The application is published on `FAMILEE_PORT` of the server
  (3000 unless you change it), over plain HTTP. Set `BETTER_AUTH_URL=http://<server-ip>:<FAMILEE_PORT>`
  and nothing else. Plain HTTP is fine on a home network. For the internet, put an HTTPS proxy in
  front of the application.
- **Behind Traefik over HTTPS.** Set `BETTER_AUTH_URL=https://<domain>` and, in your own compose
  override, drop the published port, join the proxy network and add the routing labels for your
  domain, so the archive is reachable only through Traefik. Set `TRUSTED_PROXIES` to the subnet of
  the Traefik network, for example `192.168.90.0/24`; that lets the sign-in limit see the real
  address of each person instead of Traefik's. In the address-and-port mode leave it empty.

`BETTER_AUTH_URL` must be exactly the address your browser uses, with the scheme and the port. If it
differs, sign-in is refused as coming from another site.

**4. Build and start.**

```bash
docker compose build
docker compose up -d
docker compose logs -f familee
```

To run the image published to the registry instead of building it on the server, run
`docker compose pull` instead of `docker compose build`. The published tag is `FAMILEE_VERSION`
(default `latest`); pin an exact release there so an upgrade is a visible change of that number
followed by `up -d`.

The container brings the schema up to the version of the image before the server starts, so there is
no migration step of its own: an update is `pull` (or `build`) and `up -d`. Set `SKIP_MIGRATIONS=1`
to skip that. The `tools` service is a short-lived container that contains only `psql`, so you do
not need to install anything on the server; it stays for the demo seed and the smoke tests.

**5. Demo data (optional).** The demo shows the program with a made-up family, the Callahans of
Pittsburgh and Cleveland, over four generations. The family uses almost everything Familee can store:
immigration, a war death, two marriages, an annulment, a civil union, a stepson, an adopted son,
approximate dates, places, sources, citations and notes. It is a good way to look around before you
enter your own family.

You can create it in two ways. The first is the command line:

```bash
docker compose --profile tools run --rm tools seed
```

The second is a button on the profile page of an administrator, which asks for a confirmation first.
Either way, the tree with the address `demo` is replaced with the demo family, together with its
photos and files. Your own trees are not touched.

## Accounts and access

Public sign-up is closed. The first person opens `<BETTER_AUTH_URL>/setup` once and creates the
administrator account. After that the page does not exist any more. Everyone else gets an invitation
link from an owner or an administrator of a tree. The link works for 7 days and only once.

Invitation acceptance uses the suite's shared 120-second lease. Failed user or credential creation can be retried;
stale requests cannot keep a second new account. Cleanup touches only this request's fresh,
unreferenced account, never an existing signed-in member. Once a credential exists, the
invitation remains consumed even if a later operation fails.

Roles are given per tree: owner, administrator, co-author and viewer. An invitation can give any role
except owner. Owners and administrators change roles and remove members on the members page. An
administrator cannot change another administrator or the owner, and nobody can change their own
access there. Each person sees the devices they are signed in on in their profile and can sign any
of them out.

An administrator can hand out a password reset link to a member of their tree. The link can be
issued only when the administrator outranks that person in every tree the person belongs to, and it
is shown once. Using it ends every session the account has, so whoever knew the old password is
signed out everywhere.

`BETTER_AUTH_URL` must be the address your browser uses, with the port, for example
`http://192.168.0.10:3000` or `https://archive.example.com`. Otherwise the sign-in requests are
refused.

## Time zone

`APP_TIME_ZONE` is a time zone name such as `Europe/Berlin`. The default is `Asia/Vladivostok`. It sets
the time zone of the container, so every time on the screen is shown in it. The birthdays of the next
two weeks are also counted from the day in this zone.

## Settings

Besides the settings named in the steps above, these variables in `.env` change the archive. Leave
one out and it takes the default given here.

- `APP_TIME_ZONE` - the time zone, see "Time zone" above.
- `TRUSTED_PROXIES` - the proxies in front of the archive, as addresses or CIDR ranges separated by
  commas. Empty in the address-and-port mode; in the Traefik mode, the subnet of `TRAEFIK_NETWORK`.
- `MAP_TILE_URL` - the tile server the map asks for its streets, with `{z}`, `{x}` and `{y}` filled in
  by the map. The default is OpenStreetMap, `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. Its usage
  policy asks a busy site to name a tile server of its own, and this is the setting for it.
- `MAP_ATTRIBUTION` - the line of credit in the corner of the map. The default is
  `© OpenStreetMap contributors`; change it together with `MAP_TILE_URL`.
- `MEDIA_ROOT` - the folder in the container where the photographs and files are kept. The default is
  `/data/media`, which is the `familee_data` volume of the compose files.
- `MEDIA_MAX_UPLOAD_MB` - the size limit of one uploaded file, in megabytes. The default is 25. The
  limit of a GEDCOM file is fixed at 25 MB and does not follow this setting.
- `DATABASE_POOL_MAX` - how many connections one application container opens to Postgres. The default
  is 10. The database is shared with other applications, so the pool stays modest.

## Database changes

The structure of the database is written in plain SQL, in the `db/migrations` folder. Each file adds
one change and is applied once, in order. The container applies the pending ones itself on start, so
an update is `pull` (or `build`) and `up -d`. The `tools` service can apply them by hand as well,
and it also loads the demo seed (`seed`) and runs the smoke tests (`test`).

### Rolling back

Migrations are forward-only: there are no down files, and an older image does not undo what a newer
one has done - the runner only skips the versions already recorded and never touches an applied one.
Going back to an earlier release is therefore a change of the image number, not of the schema:

```bash
# In .env: FAMILEE_VERSION=0.5.2 (the release you return to).
docker compose pull && docker compose up -d
```

That is safe while the newer release only added things, as Familee's migrations do: new columns with
defaults, new tables, new functions. It is not safe when the newer release changed data on the way -
a release whose notes say the data must be prepared by hand - and then the way back is the backup
taken before the upgrade (see "Backups"). Take that backup before every upgrade, not after a
misfortune. `SKIP_MIGRATIONS=1` keeps a container from applying anything at all, which is useful for
a second instance that must not touch the schema.

## Languages

The duplicate-merge summary uses the locale’s plural forms for the number of records merged.

The interface is in English by default, and Russian is at `/ru`. To add a language, create one file,
`messages/<code>.json`. The easiest start is a copy of `messages/en.json`: translate the values and set
`locale.name` to the name of the language, written in that language. The languages are read from the
file names when the image is built, so there is nothing else to change.

You do not have to translate the whole file at once. A key that is missing or empty falls back to
English, so a half-translated language still works.

## Versions

Familee follows [Semantic Versioning](https://semver.org). While the major number is 0, the version is
0.MINOR.PATCH:

- a fix is a PATCH release;
- a new feature or a change of behaviour is a MINOR release;
- a change that needs manual work on the data or the configuration is a MINOR release too, and the
  release notes say what to do.

Each version is a tag `vX.Y.Z`. The tag publishes the image `ghcr.io/john710/familee:X.Y.Z` (with the
tags `X.Y` and `latest`) and a GitHub release titled "Familee X.Y.Z". The notes of the release group
the commits by their type: features, improvements, bug fixes, documentation, build and release, and
other. The image is scanned for known vulnerabilities with Trivy. The scan only reports them; a
finding does not stop the release.

Dependabot proposes updates once a week (`.github/dependabot.yml`): the npm packages (minor and
patch updates in one pull request), the GitHub Actions, the Node base image of the Dockerfile and
the Postgres image of the tools service. Every proposal runs the tests; an accepted one goes into
the next release.

## License

Familee is released under the [MIT License](LICENSE). You may use, copy, change, fork and redistribute
it, including for commercial purposes, as long as the copyright and the permission notice stay in place.

## Backups

Your data is in two places: the `familee` schema in Postgres, and the `familee_data` volume with the
original photos and their previews. Back up both, and prove the copy is readable.

```bash
# 1. The database. No -t: docker's pseudo-terminal rewrites line endings and the binary
#    archive can no longer be read by pg_restore.
docker exec postgres pg_dump -U <superuser> --schema=familee --format=custom familee \
    > familee-$(date +%F).dump

# 2. Prove it: pg_restore lists the archive, and fails loudly if the dump is broken.
docker exec -i postgres pg_restore -l /dev/stdin < familee-$(date +%F).dump > /dev/null

# 3. The files. Take this right after the dump, so both describe almost the same moment.
docker run --rm -v familee_data:/data:ro -v "$PWD:/backup" alpine \
    tar czf /backup/familee-media-$(date +%F).tar.gz -C /data .
```

### Restoring

Stop the application first, so that nothing writes while the schema is replaced, then restore the
database and put the files back:

```bash
docker stop familee

docker exec -i postgres psql -U <superuser> -d familee \
    -c 'drop schema if exists familee cascade'
docker exec -i postgres pg_restore -U <superuser> -d familee --no-owner \
    < familee-YYYY-MM-DD.dump

docker run --rm -v familee_data:/data -v "$PWD:/backup" alpine \
    sh -c 'rm -rf /data/* && tar xzf /backup/familee-media-YYYY-MM-DD.tar.gz -C /data'

docker start familee
```

Run the restore once on a spare database before you need it. A backup nobody has restored is a hope,
not a backup.

## Monitoring

The container's healthcheck asks `/api/ready`, which answers 200 only when Postgres
answers. `docker ps` therefore shows a container whose
database is gone as unhealthy instead of as working. The same address serves an external monitor
(Uptime Kuma, Gatus, a `curl` from cron):

```bash
curl -fsS https://familee.example.com/api/ready
# {"status":"ready","checks":{"database":true},"time":"..."}
```

`/api/health` stays as the cheap liveness check - the process answers, the database is not asked -
for a load balancer that must not pay for a query on every request.

## What comes next

The main items still open are: checking the newest features in a browser, citations for families and
places, and checking how the tree lays out on a real family.

## Development conventions

Dropdowns inherit their overlay keyboard scope: Escape closes an open menu before its dialog or palette, while a newly opened modal keeps priority over background menus.

Modal dialogs, tooltips, dropdown keyboard handling and confirmation queues use the same suite core. Dialogs keep focus and page scroll locked across nested windows; confirmations are answered in order and pending requests resolve as cancelled on teardown.

Environment numbers are whole decimal integers: blank values use their documented defaults, and invalid, zero, negative or out-of-range values are refused without logging them. The container validates and normalizes its internal `PORT` (1–65535) before generating secrets, migrating or starting the server. Optional OIDC settings are trimmed; issuer/client ID/client secret must be supplied together, with an HTTP(S) issuer. Signing and encryption secret bytes are not normalized. Web responses use the shared nosniff/frame/referrer/permissions baseline; domain CSP and route exceptions remain explicit.

Invitation reservations and acceptance check affected-row counts directly, so changing a claim's own predicate cannot turn success into failure on MySQL. Ordinary row readbacks retain ownership predicates; MySQL readback is not atomic `RETURNING`.

The same write-count checks cover invitation revocation and moving a person to or from the trash, retaining the tree boundary and distinguishing repeated requests.

Sign-in counters have a fixed memory bound: saturation rejects new identities without evicting active limits. Forwarded client addresses require explicit `TRUSTED_PROXIES` IPs/CIDRs; empty configuration ignores forwarded IPs. The origin must be reachable only through those proxies, which must overwrite or append the real sender to `X-Forwarded-For`.

The suite uses the same `.gitattributes`: text files use LF on every platform, while binary assets remain byte-for-byte unchanged.

### Database contract checks

Database leases, write orchestration, bounded state keys and SQL error classification use the same suite core, with adapters preserving each application's schema, IDs and timestamp encoding. SQLite contracts run in `npm test`. Optional real PostgreSQL/MySQL checks run with an explicit disposable `TEST_DB_URL` whose database name starts with `suite_db_core_`:

```sh
node --import ./tests/resolve.mjs --test scripts/test-db-core.mjs
# After applying the application's migrations to a separate disposable fixture:
TEST_APP=APP node --import ./tests/resolve.mjs --test scripts/test-db-adapter.mjs
```

Set `TEST_APP` to the project name (`homehub`, `familee` or `finapp`); Familee's PostgreSQL contract also sets `TEST_PG_DRIVER=postgres-js`. The core fixture refuses a nonempty database. Never use a production database. MySQL readback preserves the complete ownership condition and is not atomic SQL RETURNING; state claims use affected-row checks instead.

## Shared application controls

The suite header, desktop/mobile navigation, account menu, language and theme controls, help dialog, notification feed, and footer share one implementation across HomeHub, Familee and FinApp. Help lists the implemented Ctrl/Cmd+K, ?, and Escape shortcuts. Notification failures remain visible and can be retried; failed read requests keep unread counts intact. Shared React/DOM contracts cover these controls alongside the modal contracts. The brand line allows room for descenders, and hover tooltips are shown after their viewport position is calculated.

## Keeping suite copies in sync

Run `node scripts/check-suite.mjs` to verify copied suite sources against the shared manifest. Pass `--peer homehub=../homehub`, `--peer familee=../familee`, `--peer finapp=../finapp`, and `--peer homebro=../homebro` as needed, omitting this project or pointing it to the same checkout. Add `--refresh` only after copying deliberate changes to all four checkouts: refresh rejects different sources and needs all four repositories. Commit identical manifests. Only CRLF is normalized; the HomeBro CPU sampler is checked as an embedded region. The checker neither downloads nor executes peer code.

Unit workers use the same isolated preload as HomeHub: unset inherited `DATABASE_URL` and `DATABASE_URL_FILE` before `npm test`. Each worker owns a temporary SQLite database, data and media directories and removes them on exit. Application settings come from dummy project defaults; production OIDC/secrets/network settings are not inherited. Separate SQL integration contracts use `tests/resolve.mjs` with explicitly prepared disposable databases. Process isolation is required.

### Container identity, file secrets and verification

Web images run as `node` (UID/GID 1000); HomeBro retains its unprivileged `agent` user and single-file runtime. Application ports, migration paths, Familee media and notification binaries remain application-specific. Web images use the same staged dependency closure, native SQLite pruning, init process and healthcheck pattern. Runtime images contain neither build compilers nor the old curl healthcheck dependency.

Before upgrading an existing root-owned volume, stop writers and back up its database, media and encryption/signing key files. Inspect the intended data directory and prepare ownership for the runtime UID/GID, or explicitly select a compatible container user. Prepare only the application's data/media/cache directories; never recursively change ownership of the mounted host root. Existing unreadable keys or unwritable databases stop startup; the image never repairs ownership or replaces existing secrets automatically. New named volumes inherit the image's prepared data-directory ownership. Custom UIDs also need access to cache/media paths and mounted secret files.

Docker secrets are supported through `DATABASE_URL_FILE`, signing/encryption variable names with `_FILE`, and `OIDC_CLIENT_SECRET_FILE`; FinApp also accepts `COINGECKO_API_KEY_FILE`, HomeBro `AGENT_TOKEN_FILE`. Configure only variables used by that application. File contents lose one trailing line ending; other bytes remain unchanged. A nonempty variable together with its `_FILE` fails startup, as do missing or empty files. Persisted generated-key files keep their previous decoding semantics. Publishing a newly generated key uses an atomic link within the data directory; filesystems without hard-link support should use a pre-created key or a file-backed environment secret. Secret files must be readable by the selected runtime user; contents and file paths are not printed by the loader. The maintenance secret-migration CLI also understands file-backed database URLs and encryption keys.

The shared CI tests code, builds the full runtime image and checks its non-root startup/health, then gates tag publication on real PostgreSQL/MySQL migration and storage contracts and notification Go tests where applicable. Familee keeps its seed/SQL smoke checks. Images publish only for version tags on native amd64/arm64 runners; beta tags are prereleases and do not move stable aliases. Release notes use published ancestor releases rather than timestamps or failed tags. The first release includes the initial commit. Unit discovery includes nested `.test.ts` and `.test.mjs` files across platforms.

Deployment remains an explicit operation. Public examples must use operator-supplied network addresses, resource limits, file-backed secrets and a reverse proxy; no owner's infrastructure belongs in repository files. Existing local Compose files are not changed by this infrastructure refactor.

Photo reads, mutations and upload ingestion have separate modules. Gallery queries avoid loading the upload processor; callers retain the same tree ownership and media contracts.

Photo gallery queries use dialect-aware table identifiers and portable ordering with undated media last.

Whitespace-only file secrets are rejected before fallback generation or startup. SQL fixture child processes inherit OS settings and explicit dummy/fixture values, excluding production secret files, proxies and Node preload flags.

Calendar feeds in Familee and FinApp share iCalendar text escaping, UTF-8 line folding, and CRLF serialization. Each app keeps its existing event identifiers and recurrence rules.

Photo ingestion publishes the media row and its variants in one database transaction. Concurrent uploads with the same checksum reuse the committed photo.

The release checker shares one lookup across simultaneous requests and caches failed lookups for less time than successful ones.

Run the shared catalogue checker with npm run test:i18n. Every catalogue in the root messages directory must contain the same nonempty text keys, including the required Russian and English catalogues.

### Notification key and persistent directories

Familee includes the same checked Go notification sender as HomeHub and FinApp, installed as `familee-shoutrrr`. The container reads `APP_ENCRYPTION_KEY_FILE`, or preserves the raw base64 `APP_ENCRYPTION_KEY`; when neither is configured it keeps a generated 32-byte key as `.encryption-key` in the existing data directory. Back up that key with encrypted notification settings. The existing session key is kept separately.

The default SQLite file is `/app/data/familee.db`; the default media and generated-key directory is `/data`. Both locations must be persisted when using SQLite. `VOLUME` declares mount points and may create anonymous volumes; it is not a backup or a guarantee that data survives `down`/`up` or volume renewal. Use explicit named or bind mounts. This volume-only fragment belongs inside a complete Compose configuration with its own resource limits, file secrets, selected network addresses and reverse-proxy settings:

```yaml
services:
  familee:
    volumes:
      - app_database:/app/data
      - app_media:/data
volumes:
  app_database:
  app_media:
```

Database/data/media access is checked before generating keys. Startup never changes existing ownership, migrates directories or replaces unreadable keys. Prepare the required permissions explicitly while writers are stopped; keep an independent backup.

Profile identity, avatars, linked credentials, sessions and API keys share the suite transport. The existing Familee keys and their bearer format remain valid.

When a tree administrator issues a password reset link, the generated URL is returned only to that request. Better Auth manages the expiring reset token.

Profile and Settings use the suite’s shared account controls. Notification preferences are under Settings. Existing domain management tools remain available.

The web apps use the same theme stylesheet and delivery settings. Push registration is managed separately for each browser, and saved Shoutrrr targets stay on the server.

Browser push and Shoutrrr are managed from the shared notification settings. The server stores private VAPID keys and Shoutrrr targets in the encrypted format and never returns them to the settings page. Tests use the signed-in account and are rate limited.
