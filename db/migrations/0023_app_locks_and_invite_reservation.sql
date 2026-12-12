-- Familee - migration 0023: database-backed leases and invitation reservations
--
-- app_locks is the row lib/db-lock.ts inserts to serialize a short critical section
-- across requests and processes (the first-run setup in lib/accounts.ts and the OIDC
-- create hook in lib/auth.ts); the unique lock_key admits one holder, token names it,
-- updated_at is refreshed by a heartbeat and a row stale for two minutes may be taken
-- over, as in HomeHub's notification_state.
--
-- invitations.reservation_token/reserved_until let accepting an invitation reserve it
-- BEFORE the invitee's account is created (lib/services/access.ts), so the loser of a
-- double accept never gets an orphan account: the reservation is consumed with the
-- acceptance or cleared when the creation fails.
--
-- Idempotent: every statement can run again without harm.

begin;

create table if not exists familee.app_locks (
    id uuid primary key default gen_random_uuid(),
    lock_key text not null,
    token text not null,
    updated_at timestamptz not null default now()
);

create unique index if not exists app_locks_lock_key_key
    on familee.app_locks (lock_key);

create index if not exists app_locks_updated_idx
    on familee.app_locks (updated_at);

alter table familee.invitations
    add column if not exists reservation_token text,
    add column if not exists reserved_until timestamptz;

insert into familee.schema_migrations (version)
values ('0023_app_locks_and_invite_reservation')
on conflict do nothing;

commit;
