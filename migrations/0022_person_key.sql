create table person_key (
  person_id uuid not null,
  n integer not null,
  wrapped bytea not null,
  iv bytea not null,
  ring_key_id text not null,
  created_at timestamptz not null default now(),
  primary key (person_id, n),
  constraint person_key_n_positive check (n >= 1)
);
