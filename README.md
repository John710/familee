<p align="center">
  <img src="src/app/icon.svg" alt="Familee" width="96">
</p>

<h1 align="center">Familee</h1>

<p align="center">A family tree and archive on your own server.</p>

<p align="center">
  <a href="https://github.com/John710/familee/pkgs/container/familee"><img alt="Docker Image" src="https://ghcr-badge.egpl.dev/john710/familee/size?color=%2344cc11&amp;tag=latest&amp;label=image+size"></a>
  <a href="https://github.com/John710/familee/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/John710/familee?color=%2344cc11"></a>
  <a href="https://github.com/John710/familee/actions"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/John710/familee/docker.yml?label=build"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a>
  · <a href="docs/guide.md">Guide</a>
  · <a href="https://github.com/John710/familee/releases">Releases</a>
  · <a href="https://github.com/John710/familee/issues">Issues</a>
  · <a href="README.ru.md">Русский</a>
</p>

![Family tree with the person panel open](docs/images/tree.png)

<details>
<summary>More screenshots</summary>

![Person page with a timeline of life events](docs/images/person.png)

</details>

## Features

- Explore family relationships, timelines, places and sources.
- Keep photos and documents in albums and invite relatives to your tree.
- Import and export GEDCOM and subscribe to birthdays through iCalendar.

## Quick start

You need Docker and Docker Compose.

```bash
git clone https://github.com/John710/familee.git
cd familee
cp .env.example .env
```

The Compose example uses an existing PostgreSQL server. Prepare the database and external Docker network as described in the [setup guide](docs/guide.md#first-run). Set `DATABASE_URL`, `DATA_NETWORK` and `BETTER_AUTH_URL` in `.env`.

```bash
docker compose up -d
```

Open `http://localhost:3000` or the address you configured and complete the initial setup.

## Documentation

- [Guide](docs/guide.md) — configuration and development.
- Configuration examples — [`.env.example`](.env.example), [`docker-compose.yml`](docker-compose.yml).
- [Changelog](CHANGELOG.md) · [Container images](https://github.com/John710/familee/pkgs/container/familee).
- [MIT license](LICENSE).
