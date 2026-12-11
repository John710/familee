-- Familee - migration 0021: two-factor authentication (better-auth twoFactor plugin)
--
-- The plugin's switch lives on the user row; the secret and backup codes live in their own
-- table, one row per user. Existing columns of better-auth (sessions, accounts,
-- verifications) already match the plugin; only these two pieces are new.
--
-- Idempotent: every statement can run again without harm.

begin;

alter table familee.users
    add column if not exists two_factor_enabled boolean default false;

create table if not exists familee.two_factor (
    id text primary key,
    secret text not null,
    backup_codes text not null,
    user_id text not null references familee.users (id) on delete cascade,
    verified boolean default true,
    failed_verification_count integer default 0,
    locked_until timestamptz
);

create index if not exists twoFactor_secret_idx
    on familee.two_factor (secret);

create index if not exists twoFactor_userId_idx
    on familee.two_factor (user_id);

insert into familee.schema_migrations (version)
values ('0021_two_factor')
on conflict do nothing;

commit;
