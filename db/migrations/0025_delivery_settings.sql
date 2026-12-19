begin;

alter table familee.users
    add column if not exists vapid_public_key text,
    add column if not exists vapid_private_key text,
    add column if not exists vapid_subject text,
    add column if not exists shoutrrr_url text;

create table if not exists familee.push_subscriptions (
    id uuid primary key,
    user_id text not null references familee.users(id) on delete cascade,
    endpoint text not null,
    endpoint_hash varchar(64) not null,
    p256dh text not null,
    auth text not null,
    created_at timestamptz not null
);
create unique index if not exists push_subscriptions_endpoint_hash_unique on familee.push_subscriptions (endpoint_hash);
create index if not exists push_subscriptions_user_idx on familee.push_subscriptions (user_id);

insert into familee.schema_migrations (version) values ('0025_delivery_settings') on conflict do nothing;
commit;
