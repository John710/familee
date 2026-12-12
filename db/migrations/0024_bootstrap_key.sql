-- Familee - migration 0024: the one-time bootstrap marker on users
--
-- users.bootstrap_key carries "initial-admin" on the first administrator ever
-- created (first-run setup or first OIDC sign-in, see lib/accounts.ts and the
-- create hook in lib/auth.ts); the unique index makes a second claim impossible
-- at the database level, as in HomeHub. Ordinary accounts leave it null, and
-- every dialect admits any number of nulls.
--
-- Idempotent: every statement can run again without harm.

begin;

alter table familee.users
    add column if not exists bootstrap_key text;

create unique index if not exists users_bootstrap_unique
    on familee.users (bootstrap_key);

insert into familee.schema_migrations (version)
values ('0024_bootstrap_key')
on conflict do nothing;

commit;
