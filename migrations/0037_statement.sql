create table statement (
  person_id uuid not null references person(id),
  id uuid not null,
  text text not null,
  reading jsonb not null,
  patterns jsonb not null,
  created_at timestamptz not null default now(),
  primary key (person_id, id)
);
