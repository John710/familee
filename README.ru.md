<p align="center">
  <img src="src/app/icon.svg" alt="Familee" width="96">
</p>

<h1 align="center">Familee</h1>

На телефоне внутри семейного дерева доступны вкладки дерева, людей, календаря и галереи.
Редакторы могут сразу открыть форму добавления человека.

<p align="center">Семейное древо и архив на своём сервере.</p>

<p align="center">
  <a href="https://github.com/John710/familee/pkgs/container/familee"><img alt="Docker Image" src="https://ghcr-badge.egpl.dev/john710/familee/size?color=%2344cc11&amp;tag=latest&amp;label=размер+образа"></a>
  <a href="https://github.com/John710/familee/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/John710/familee?color=%2344cc11"></a>
  <a href="https://github.com/John710/familee/actions"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/John710/familee/docker.yml?label=сборка"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center">
  <a href="#быстрый-старт">Быстрый старт</a>
  · <a href="docs/guide.ru.md">Руководство</a>
  · <a href="https://github.com/John710/familee/releases">Релизы</a>
  · <a href="https://github.com/John710/familee/issues">Ошибки и предложения</a>
  · <a href="README.md">English</a>
</p>

![Семейное древо с открытой боковой панелью](docs/images/tree.png)

<details>
<summary>Ещё скриншоты</summary>

![Карточка человека с хронологией событий](docs/images/person.png)

</details>

## Возможности

- Изучайте родственные связи, события, места и источники.
- Храните фотографии и документы в альбомах и приглашайте родственников в древо.
- Импортируйте и экспортируйте GEDCOM и подписывайтесь на дни рождения через iCalendar.

## Быстрый старт

Понадобятся Docker и Docker Compose.

```bash
git clone https://github.com/John710/familee.git
cd familee
cp .env.example .env
```

Пример Compose использует существующий сервер PostgreSQL. Подготовьте базу и внешнюю сеть Docker по [инструкции](docs/guide.ru.md#первый-запуск). Укажите `DATABASE_URL`, `DATA_NETWORK` и `BETTER_AUTH_URL` в `.env`.

```bash
docker compose up -d
```

Откройте `http://localhost:3000` или настроенный вами адрес и пройдите первоначальную настройку.

### Вход через OpenID Connect

Укажите `OIDC_ISSUER`, `OIDC_CLIENT_ID` и `OIDC_CLIENT_SECRET`, чтобы провайдер
появился на странице входа. Зарегистрируйте у провайдера публичный адрес приложения
с путём `/api/auth/callback/oidc`. Используйте конфиденциальный клиент, поток
Authorization Code и области доступа `openid profile email`. В Docker можно
смонтировать секрет и указать его путь в `OIDC_CLIENT_SECRET_FILE`.

### Почта аккаунта

Чтобы включить подтверждение email и восстановление пароля, задайте
`AUTH_SMTP_URL_FILE` (или `AUTH_SMTP_URL`) и `AUTH_SMTP_FROM`. Поддерживается
SMTP с STARTTLS (`smtp://`) или с TLS при подключении (`smtps://`).
Переменные перечислены в [.env.example](.env.example).

## Документация

- [Руководство](docs/guide.ru.md) — настройка и разработка.
- Примеры настроек — [`.env.example`](.env.example), [`docker-compose.yml`](docker-compose.yml).
- [Список изменений](CHANGELOG.md) · [Образы](https://github.com/John710/familee/pkgs/container/familee).
- [Лицензия MIT](LICENSE).
