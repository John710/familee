<p align="center">
  <img src="public/logo.svg" alt="Familee" width="420">
</p>

# Familee — family tree

*Read this in another language: [Русский](README.ru.md)*

Familee is a place to keep your family's archive: the people, their marriages and children, the
events in their lives, the places they lived, the documents they came from and their photographs.
The tree is drawn as cards with a picture and a name. A click on a card opens it, and you can edit
it right there.

It runs on your own server. Your records stay in your database and your photographs in your photo
storage. Two things do reach the internet, the map tiles and the check for a new release; both are
described under "Server requirements". The program uses the Postgres and Redis containers that are
already running on your server and does not start its own. You choose how to reach it: by the
server's IP address and a port, which is the default, or behind Traefik over HTTPS with a domain of
your own.

The interface is in English by default and in Russian at `/ru`.

## What it does

- **People and families.** Each person has names, sex, birth and death dates, notes, other names
  (maiden, married, nickname) and life events with places. Dates can be as vague as the sources
  are: "about 1901" or "between 1915 and 1918". A family links partners and children, and the
  program will not let someone become their own ancestor.
- **Possible duplicates.** The archive looks for people who carry the same name (whatever the case or
  the accents) and shows them on a page of the tree. A pair whose years of birth differ is not
  listed, and neither is one whose years of death differ, unless the years of birth agree. It never
  merges anything by itself: you keep the record that is right, and the names, events, notes,
  photographs and unions of the others move onto it.
- **A check of the data.** The archive gathers the records that look impossible - a death before a
  birth, a child born before a parent or after the mother's death, a mother or a father of an
  impossible age, a life longer than a hundred and ten years, a date that has not happened, a
  marriage before a partner was born, two births or two deaths on one person - and shows them on a
  page of the tree with a link to each card. Nothing is changed there: the page only points at the
  records that deserve a second look.
- **The tree.** Cards with a photo and the years, drawn from top to bottom. A click opens a panel
  with the timeline, the notes and the photo album. Focus mode shows only the ancestors and
  descendants of one person. If you choose yourself in the tree, every card shows how it is related
  to you. Search brings the matching person into view. Living people show their current age, and
  people who have died show the age they reached.
- **Photographs.** Each person has an album with one main photo, which you can crop to the square
  the card shows. Events can have their own photos, and the gallery shows the photos of the whole
  tree. A photograph takes a caption, you put the album in the order you want, and you can say who
  is in a picture - the names follow it into the viewing window. Files can be dropped onto the album
  as well as chosen, and a whole batch goes in at once. Not only photographs: a document, a
  recording, a film or any other file goes into the same album and under the same event, the gallery
  gathers the tree's documents, recordings and films in one list, and the viewing window plays a
  recording, shows a PDF or offers the file to download. A file that no person's album holds is
  listed in the gallery's "Outside the albums" section, and an editor can delete one that nothing
  uses.
- **Library.** Places, arranged inside each other (a city inside a region, a cemetery inside a
  city). Sources, such as a census page or a letter, and the citations that point from a person or
  an event to a source. Stories and notes. A search across all of it.
- **A map of the places.** Give a place its latitude and longitude and it appears on the map of the
  tree; choose a person and the map draws the road their life walked, from the first located event
  to the last, with the stops numbered and listed below in their days. The tiles come from
  OpenStreetMap unless the `MAP_TILE_URL` setting names your own tile server (see "Settings").
- **Birthdays.** The birthdays of the next two weeks from all your trees: in the bell in the top bar,
  on the home page, on the tree page, and on the members and people pages. Only living people are
  counted, only those whose birth day is known exactly, and nobody older than 110.
- **The project links.** The profile menu — the profile, the language and the sign-out — carries
  "Star on GitHub" and "Report an issue": the repository and its issue list open in a new tab.
- **GEDCOM.** You can import a GEDCOM file of up to 25 MB; the program reads its version from the
  header (5.5, 5.5.1 or 7.0). You see a preview first and confirm before anything is written. A
  person of the file is joined to a person already in the tree only when the surname, the given name
  and the year of birth agree and no patronymic or year of death contradicts them. Everyone else is
  added as a new person, and the duplicates page can merge the two. The preview shows which
  people are joined. A whole tree can be exported as GEDCOM 7.0, including the unions that have
  children but no partner.
- **Calendar.** The birthdays and the wedding days of a tree go out as an iCalendar feed. The
  address is on the tree page (it carries the tree's own key, so keep it to yourself); a calendar
  app on a phone subscribes to it beside everything else. Only dates with a full day are in the
  feed: an event known to the month would land on a day nobody recorded. The birthdays are those of
  the living, as in the bell. An administrator can give the feed a new address; the old one stops
  working. The same key also opens a small JSON list of the upcoming birthdays
  (`GET /api/calendar/<token>/birthdays?days=14`) for other apps on the home network.
- **Access.** Each tree has its own members with roles: owner, administrator, co-author or viewer.
  Members come in through invitation links, and an administrator can hand out a password reset link
  (see "Accounts and access"). The owner and administrators can see the change history. An owner can
  delete a tree; an editor can move a person to the trash.
- **Trash.** Moving a person out of the tree puts them in its trash instead of destroying anything:
  the names, the events, the notes, the photographs and the unions stay, and the tree simply stops
  showing them. An editor can bring anybody back at any time. The owner and the administrators can
  also delete them for good, and only then do the files go.

## Screenshots

<table>
  <tr>
    <td><img src="docs/images/tree.png" alt="The family tree" width="300"></td>
    <td><img src="docs/images/tree_card.png" alt="A card in the tree and its panel" width="300"></td>
    <td><img src="docs/images/person.png" alt="A person page: the timeline and the age" width="300"></td>
  </tr>
</table>

## Under the hood

The application is written in TypeScript on Next.js 16 with React 19. The data is in Postgres and is
read through Drizzle ORM. Sign-in is handled by better-auth, with sessions in Postgres and a cache
in Redis. The look is Tailwind CSS with daisyUI. Translations use next-intl. The tree is drawn with
@xyflow/react, and its layout is our own code. Photo previews are made with sharp.

The browser talks to the server through route handlers under `src/app/api`, called with `fetch`;
there are no server actions. Most of them need a session. Two endpoints are meant for other machines
on the home network, which have no session and carry the tree's own calendar token instead: the
iCalendar feed at `/api/calendar/<token>` and the JSON birthdays list at
`/api/calendar/<token>/birthdays`. The token lives in `familee.trees.calendar_token`; an unknown one
is answered like a tree that does not exist.

A person can also give another app on the home network an **API key** (migration 0020,
`familee.api_key`; only the SHA-256 hash and the last four characters are stored). The profile page
creates a key, shows its token once and revokes it. A request sends it as
`Authorization: Bearer <key>`; it authenticates `GET /api/integrations/birthdays?days=14` (default
14, clamped to 1..90), which returns the key owner's upcoming birthdays across every tree they belong
to, with absolute `photoUrl` and `href`. This is the feed the
[HomeHub](https://github.com/John710/homehub) dashboard's birthdays widget reads — no browser
session, just the key.

## Server requirements

- Docker with the compose plugin.
- Postgres and Redis already running on the server. The Postgres server needs the `pgcrypto`,
  `pg_trgm` and `btree_gin` extensions available.
- The Postgres and Redis containers must be reachable by name from one Docker network, the one set
  as `DATA_NETWORK`. The application joins that network and connects to them by name.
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
must set `DATABASE_URL`, `REDIS_URL`, `DATA_NETWORK` and `BETTER_AUTH_SECRET`. For the secret, run
`openssl rand -base64 48`.

**3. How the archive is reached.** Choose one of two ways in `.env`:

- **By IP address (the default).** The application is published on `FAMILEE_PORT` of the server
  (3000 unless you change it), over plain HTTP. Set `BETTER_AUTH_URL=http://<server-ip>:<FAMILEE_PORT>`
  and nothing else. Plain HTTP is fine on a home network. For the internet, put an HTTPS proxy in
  front of the application.
- **Behind Traefik over HTTPS.** Set `FAMILEE_HOST` to your domain and `BETTER_AUTH_URL=https://<domain>`.
  Then enable the Traefik overlay in `.env`:

  ```bash
  COMPOSE_FILE=docker-compose.build.yml:docker-compose.traefik.yml
  ```

  Set `TRUSTED_PROXIES` to the subnet of the Traefik network, for example `192.168.90.0/24`. That lets
  the sign-in limit see the real address of each person instead of Traefik's. In the address-and-port
  mode leave it empty. The overlay connects the application to the proxy network `TRAEFIK_NETWORK`,
  adds the routing for your domain and removes the published port, so the archive is reachable only
  through Traefik. The entrypoint and the certificate resolver are set by `TRAEFIK_ENTRYPOINT` and
  `TRAEFIK_CERTRESOLVER`.

`BETTER_AUTH_URL` must be exactly the address your browser uses, with the scheme and the port. If it
differs, sign-in is refused as coming from another site.

**4. Build and start.**

```bash
docker compose build
docker compose up -d
docker compose logs -f app
```

To run the image published to the registry instead of building it on the server, set
`COMPOSE_FILE=docker-compose.image.yml` in `.env` and run `docker compose pull` instead of
`docker compose build`. The file pins an exact release in `FAMILEE_VERSION` - its default is the
release the file was published with, never `latest` - so an upgrade is a change of that number and
`up -d`. The two compose files describe the same services.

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
  `/data/media`, which is the `familee_media` volume of the compose files.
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

Your data is in two places: the `familee` schema in Postgres, and the `familee_media` volume with the
original photos and their previews. Back up both, and prove the copy is readable.

```bash
# 1. The database. No -t: docker's pseudo-terminal rewrites line endings and the binary
#    archive can no longer be read by pg_restore.
docker exec postgres pg_dump -U <superuser> --schema=familee --format=custom familee \
    > familee-$(date +%F).dump

# 2. Prove it: pg_restore lists the archive, and fails loudly if the dump is broken.
docker exec -i postgres pg_restore -l /dev/stdin < familee-$(date +%F).dump > /dev/null

# 3. The files. Take this right after the dump, so both describe almost the same moment.
docker run --rm -v familee_media:/data:ro -v "$PWD:/backup" alpine \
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

docker run --rm -v familee_media:/data -v "$PWD:/backup" alpine \
    sh -c 'rm -rf /data/* && tar xzf /backup/familee-media-YYYY-MM-DD.tar.gz -C /data'

docker start familee
```

Run the restore once on a spare database before you need it. A backup nobody has restored is a hope,
not a backup.

## Monitoring

The container's healthcheck asks `/api/ready`, which answers 200 only when both Postgres and Redis
answer and names the one that is down otherwise. `docker ps` therefore shows a container whose
database is gone as unhealthy instead of as working. The same address serves an external monitor
(Uptime Kuma, Gatus, a `curl` from cron):

```bash
curl -fsS https://familee.example.com/api/ready
# {"status":"ready","checks":{"database":true,"redis":true},"time":"..."}
```

`/api/health` stays as the cheap liveness check - the process answers, the database is not asked -
for a load balancer that must not pay for a query on every request.

## What comes next

The main items still open are: checking the newest features in a browser, citations for families and
places, and checking how the tree lays out on a real family.
