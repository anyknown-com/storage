create table connection (
  person_id uuid not null references person(id),
  provider text not null,
  method text not null,
  secret bytea not null,
  iv bytea not null,
  key_id text not null,
  revision uuid not null,
  hint text not null,
  state text not null,
  models jsonb not null,
  checked_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (person_id, provider)
);
