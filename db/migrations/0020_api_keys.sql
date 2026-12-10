-- Familee - migration 0020: API keys for other apps on the home network
--
-- A key lets another app (HomeHub) read the birthdays of the key owner through
-- /api/integrations/birthdays, without a browser session. Only the SHA-256 hash of the token is
-- stored, never the token itself; last4 is kept for the list on the profile page.
--
-- Idempotent: every statement can run again without harm.

begin;

create table if not exists familee.api_key (
    id uuid primary key default gen_random_uuid(),
    user_id text not null references familee.users (id) on delete cascade,
    name text not null,
    token_hash text not null,
    last4 text,
    created_at timestamptz not null default now(),
    last_used_at timestamptz
);

create unique index if not exists api_key_token_hash_key
    on familee.api_key (token_hash);

create index if not exists api_key_user_idx
    on familee.api_key (user_id);

insert into familee.schema_migrations (version)
values ('0020_api_keys')
on conflict do nothing;

commit;
