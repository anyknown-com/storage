create table if not exists orphan_seen (key text collate "C" primary key, etag text not null, seen_at timestamptz not null);

create index if not exists orphan_seen_at on orphan_seen (seen_at);
