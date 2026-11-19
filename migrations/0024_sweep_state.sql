create table sweep_state (
  name text primary key,
  cursor text,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
