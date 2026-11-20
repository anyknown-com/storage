create table search_snapshot (
  person_id uuid not null references person (id) on delete cascade,
  key text,
  to_seq bigint not null,
  fingerprint text not null,
  search_epoch uuid not null,
  units bigint not null,
  rows integer not null,
  size bigint,
  staged_at timestamptz not null default now(),
  state text not null,
  unique (person_id, key),
  constraint search_snapshot_state_known check (state in ('staged', 'live', 'retired', 'lost', 'over')),
  constraint search_snapshot_key_unless_over check ((key is null) = (state = 'over')),
  constraint search_snapshot_size_unless_over check ((size is null) = (state = 'over')),
  constraint search_snapshot_one_current exclude using btree (person_id with =)
    where (state in ('live', 'over')) deferrable
);
