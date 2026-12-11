-- Familee - migration 0022: notifications about tree activity
--
-- One row per recipient: when somebody writes in a tree, every other member gets a row (unless
-- they switched the type off in their profile, see users.notification_prefs). The text is
-- localized for the recipient at creation time; data carries the link target. Old rows are
-- pruned by the application (the bell shows the newest fifty).
--
-- Idempotent: every statement can run again without harm.

begin;

alter table familee.users
    add column if not exists notification_prefs text;

create table if not exists familee.notifications (
    id uuid primary key default gen_random_uuid(),
    user_id text not null references familee.users (id) on delete cascade,
    type text not null,
    title text not null,
    message text not null,
    data jsonb not null default '{}'::jsonb,
    read_at timestamptz,
    created_at timestamptz not null default now()
);

create index if not exists notifications_user_read_idx
    on familee.notifications (user_id, read_at);

create index if not exists notifications_user_created_idx
    on familee.notifications (user_id, created_at desc);

insert into familee.schema_migrations (version)
values ('0022_notifications')
on conflict do nothing;

commit;
